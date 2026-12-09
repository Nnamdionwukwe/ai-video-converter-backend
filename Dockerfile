FROM node:20-alpine

# Install FFmpeg inside the Linux container
RUN apk add --no-cache ffmpeg

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the code
COPY . .

# Build the TypeScript code
RUN npm run build

# Create the uploads directory
RUN mkdir -p uploads

# Expose the port
EXPOSE 8000

# Start the production server
CMD ["npm", "start"]