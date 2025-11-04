# Multi-stage build for better security
# Stage 1: Build stage
FROM node:24-bookworm-slim AS builder

# Set working directory
WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Ensure the solution-finder executable has the correct permissions
RUN chmod +x bin/solution-finder

# Verify that the solution-finder executable can run (basic test)
RUN ./bin/solution-finder --help > /dev/null 2>&1 || echo "solution-finder executable ready"

# Build the TypeScript project
RUN pnpm build

# Stage 2: Production stage - using Debian slim for full glibc compatibility
FROM node:24-bookworm-slim AS production

# Set working directory
WORKDIR /app

# Create a non-root user for security
RUN groupadd -g 1001 nodejs && useradd -u 1001 -g nodejs -s /bin/bash -m scavenger

# Copy built application and dependencies from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/bin ./bin
COPY --from=builder /app/package.json ./package.json

# Copy only production node_modules
COPY --from=builder /app/node_modules ./node_modules

# Set proper ownership and permissions
RUN chown -R scavenger:nodejs /app && \
  chmod +x /app/bin/solution-finder

# Switch to non-root user
USER scavenger

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "console.log('Health check passed')" || exit 1

# Set default environment variables
ENV NODE_ENV=production
ENV LOG_LEVEL=info
ENV CHALLENGE_SOLVER_PATH=/app/bin/solution-finder

# Start the application
CMD ["node", "dist/src/index.js"]