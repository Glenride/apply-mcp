FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY dist ./dist
ENV APPLY_TRANSPORT=http APPLY_PORT=8792
EXPOSE 8792
CMD ["node", "dist/server.js"]
