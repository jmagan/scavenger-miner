#!/bin/bash

# Scavenger Mine Docker Deployment Script
# This script demonstrates how to run the scavenger-mine-for-all container with environment variables

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Scavenger Mine Docker Deployment${NC}"
echo "=================================="

# Set default values (you can override these by setting environment variables before running this script)
CONTAINER_NAME="${CONTAINER_NAME:-scavenger-mine}"
IMAGE_NAME="${IMAGE_NAME:-scavenger-mine-for-all}"
IMAGE_TAG="${IMAGE_TAG:-latest}"

# Required environment variables
LOG_LEVEL="${LOG_LEVEL:-info}"
API_KEY="${API_KEY:-your_api_key_here}"
MACHINE_ID="${MACHINE_ID:-$(uuidgen || echo 'generate-your-machine-id')}"
BACKEND_URL="${BACKEND_URL:-http://adatools.info}"
WORKER_NUMBER="${WORKER_NUMBER:-1}"
WORKER_THREADS="${WORKER_THREADS:-10}"
CHALLENGE_SOLVER_PATH="${CHALLENGE_SOLVER_PATH:-/app/bin/solution-finder}"

# Optional environment variables
NODE_ENV="${NODE_ENV:-production}"

echo -e "${YELLOW}Building Docker image...${NC}"
docker build -t "${IMAGE_NAME}:${IMAGE_TAG}" .

if [ $? -ne 0 ]; then
    echo -e "${RED}Failed to build Docker image${NC}"
    exit 1
fi

echo -e "${GREEN}Docker image built successfully${NC}"

# Stop and remove existing container if it exists
if [ "$(docker ps -aq -f name=${CONTAINER_NAME})" ]; then
    echo -e "${YELLOW}Stopping and removing existing container...${NC}"
    docker stop "${CONTAINER_NAME}" 2>/dev/null
    docker rm "${CONTAINER_NAME}" 2>/dev/null
fi

echo -e "${YELLOW}Starting new container...${NC}"

# Run the container with environment variables
docker run -d \
    --name "${CONTAINER_NAME}" \
    --restart unless-stopped \
    --memory-reservation=2g \
    -e LOG_LEVEL="${LOG_LEVEL}" \
    -e API_KEY="${API_KEY}" \
    -e MACHINE_ID="${MACHINE_ID}" \
    -e BACKEND_URL="${BACKEND_URL}" \
    -e WORKER_NUMBER="${WORKER_NUMBER}" \
    -e WORKER_THREADS="${WORKER_THREADS}" \
    -e CHALLENGE_SOLVER_PATH="${CHALLENGE_SOLVER_PATH}" \
    -e NODE_ENV="${NODE_ENV}" \
    "${IMAGE_NAME}:${IMAGE_TAG}"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}Container started successfully${NC}"
    echo -e "${BLUE}Container name: ${CONTAINER_NAME}${NC}"
    echo -e "${BLUE}Image: ${IMAGE_NAME}:${IMAGE_TAG}${NC}"
    echo ""
    echo -e "${YELLOW}To view logs:${NC}"
    echo "docker logs -f ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}To stop the container:${NC}"
    echo "docker stop ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}To remove the container:${NC}"
    echo "docker rm ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}Environment variables used:${NC}"
    echo "LOG_LEVEL=${LOG_LEVEL}"
    echo "API_KEY=${API_KEY}"
    echo "MACHINE_ID=${MACHINE_ID}"
    echo "BACKEND_URL=${BACKEND_URL}"
    echo "WORKER_NUMBER=${WORKER_NUMBER}"
    echo "WORKER_THREADS=${WORKER_THREADS}"
    echo "CHALLENGE_SOLVER_PATH=${CHALLENGE_SOLVER_PATH}"
    echo "NODE_ENV=${NODE_ENV}"
    echo ""
    echo -e "${YELLOW}Resource monitoring commands:${NC}"
    echo "docker stats ${CONTAINER_NAME}                    # Live resource usage"
    echo "docker exec ${CONTAINER_NAME} nproc               # Available CPU cores"
    echo "docker exec ${CONTAINER_NAME} free -h             # Memory usage"
    echo "docker logs -f ${CONTAINER_NAME}                  # View logs"
else
    echo -e "${RED}Failed to start container${NC}"
    exit 1
fi