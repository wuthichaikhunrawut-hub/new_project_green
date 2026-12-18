# Stage 1: Build Angular
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .

# จำกัด heap ของ node ตอน build กัน ng build โดน OOM-kill บน VPS ที่แรมแชร์กับ
# Jenkins/postgres/servants ตัวอื่นอยู่ด้วย (ค่าเริ่มต้นของ node ไม่ตั้งเพดานไว้)
ENV NODE_OPTIONS=--max-old-space-size=1536
RUN npm run build -- --configuration production

# Stage 2: Serve with Nginx
FROM nginxinc/nginx-unprivileged:alpine
USER root

# Remove default nginx config and copy ours
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Clear default nginx html files
RUN rm -rf /usr/share/nginx/html/*

# Copy built Angular files to nginx html folder
COPY --chown=101:101 --from=builder /app/dist/project-green/browser /usr/share/nginx/html

# Rename index.csr.html to index.html if it exists (Angular SSR builder output)
RUN if [ -f /usr/share/nginx/html/index.csr.html ]; then mv /usr/share/nginx/html/index.csr.html /usr/share/nginx/html/index.html; fi

EXPOSE 8080
USER 101
