#!/bin/bash

# Manual Docker Command Example Script
# This script shows how to manually build and run the scavenger-mine container

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Manual Docker Commands Example${NC}"
echo "====================================="

# Configuration - Modify these values as needed
CONTAINER_NAME="scavenger-mine"
IMAGE_NAME="scavenger-mine-for-all"
IMAGE_TAG="latest"

# Environment variables - MODIFY THESE VALUES
API_KEY="your_actual_api_key_here"  # Replace with your actual API key
MACHINE_ID="174d6c14-abee-40a5-9061-a1d8716de815"  # Replace with your unique machine ID
BACKEND_URL="http://adatools.info"
WORKER_NUMBER="1"
WORKER_THREADS="10"
CHALLENGE_SOLVER_PATH="/app/bin/solution-finder"
LOG_LEVEL="info"
NODE_ENV="production"

echo -e "${YELLOW}Configuration:${NC}"
echo "Container Name: ${CONTAINER_NAME}"
echo "Image: ${IMAGE_NAME}:${IMAGE_TAG}"
echo "API Key: ${API_KEY}"
echo "Machine ID: ${MACHINE_ID}"
echo "Backend URL: ${BACKEND_URL}"
echo "Worker Number: ${WORKER_NUMBER}"
echo "Worker Threads: ${WORKER_THREADS}"
echo ""

# Check if API key and Machine ID are still default values
if [ "$API_KEY" = "your_actual_api_key_here" ]; then
    echo -e "${RED}WARNING: Please update API_KEY in this script before running!${NC}"
    echo "Edit this script and replace 'your_actual_api_key_here' with your actual API key."
    echo ""
fi

if [ "$MACHINE_ID" = "174d6c14-abee-40a5-9061-a1d8716de815" ]; then
    echo -e "${YELLOW}INFO: Consider generating a unique MACHINE_ID for this instance${NC}"
    echo "You can generate one with: uuidgen"
    echo ""
fi

echo -e "${YELLOW}Step 1: Building Docker image...${NC}"
echo "Command: docker build -t ${IMAGE_NAME}:${IMAGE_TAG} ."
echo ""

docker build -t "${IMAGE_NAME}:${IMAGE_TAG}" .

if [ $? -ne 0 ]; then
    echo -e "${RED}Failed to build Docker image${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker image built successfully${NC}"
echo ""

# Stop and remove existing container if it exists
if [ "$(docker ps -aq -f name=${CONTAINER_NAME})" ]; then
    echo -e "${YELLOW}Step 2: Stopping and removing existing container...${NC}"
    echo "Command: docker stop ${CONTAINER_NAME} && docker rm ${CONTAINER_NAME}"
    echo ""
    
    docker stop "${CONTAINER_NAME}" 2>/dev/null
    docker rm "${CONTAINER_NAME}" 2>/dev/null
    
    echo -e "${GREEN}✓ Existing container removed${NC}"
    echo ""
fi

echo -e "${YELLOW}Step 3: Running the container...${NC}"
echo "Command:"
echo "docker run -d \\"
echo "  --name ${CONTAINER_NAME} \\"
echo "  --restart unless-stopped \\"
echo "  --memory-reservation=2g \\"
echo "  -e LOG_LEVEL=\"${LOG_LEVEL}\" \\"
echo "  -e API_KEY=\"${API_KEY}\" \\"
echo "  -e MACHINE_ID=\"${MACHINE_ID}\" \\"
echo "  -e BACKEND_URL=\"${BACKEND_URL}\" \\"
echo "  -e WORKER_NUMBER=\"${WORKER_NUMBER}\" \\"
echo "  -e WORKER_THREADS=\"${WORKER_THREADS}\" \\"
echo "  -e CHALLENGE_SOLVER_PATH=\"${CHALLENGE_SOLVER_PATH}\" \\"
echo "  -e NODE_ENV=\"${NODE_ENV}\" \\"
echo "  ${IMAGE_NAME}:${IMAGE_TAG}"
echo ""

# Run the container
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
    echo -e "${GREEN}✓ Container started successfully${NC}"
    echo ""
    
    # Show container status
    echo -e "${YELLOW}Container Status:${NC}"
    docker ps --filter "name=${CONTAINER_NAME}" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
    echo ""
    
    echo -e "${BLUE}Useful Commands:${NC}"
    echo ""
    echo -e "${YELLOW}View logs:${NC}"
    echo "docker logs -f ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}Check container status:${NC}"
    echo "docker ps --filter name=${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}Stop the container:${NC}"
    echo "docker stop ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}Remove the container:${NC}"
    echo "docker rm ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}Execute command inside container:${NC}"
    echo "docker exec -it ${CONTAINER_NAME} /bin/sh"
    echo ""
    echo -e "${YELLOW}Check container health:${NC}"
    echo "docker inspect --format='{{.State.Health.Status}}' ${CONTAINER_NAME}"
    echo ""
    echo -e "${YELLOW}View container resource usage:${NC}"
    echo "docker stats ${CONTAINER_NAME}"
    
else
    echo -e "${RED}Failed to start container${NC}"
    echo ""
    echo -e "${YELLOW}Troubleshooting:${NC}"
    echo "1. Check if the image was built correctly: docker images ${IMAGE_NAME}"
    echo "2. Verify environment variables are set correctly"
    echo "3. Check for port conflicts"
    echo "4. Review Docker logs: docker logs ${CONTAINER_NAME}"
    exit 1
fi