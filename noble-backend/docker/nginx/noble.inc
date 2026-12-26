# Shared by local.conf and tls.conf.
client_max_body_size 14m;
server_tokens off;
# No query strings in the log: media links carry their signature there. Set here, it replaces the image's own log.
access_log /var/log/nginx/access.log noble;

location ^~ /api/v1/ {
    limit_req zone=api burst=60 nodelay;
    include fastcgi_params;
    # The address of whoever connected. A forwarded address a client sends us is a claim, not a fact.
    fastcgi_param HTTP_X_FORWARDED_FOR "";
    fastcgi_param SCRIPT_FILENAME /srv/noble/public/index.php;
    fastcgi_param SCRIPT_NAME /index.php;
    set $app app:9000;
    fastcgi_pass $app;
    fastcgi_read_timeout 40s;
}
location ^~ /app/ {
    set $reverb reverb:8080;
    proxy_pass http://$reverb;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header Origin $live_origin;
    proxy_read_timeout 120s;
}
location / {
    set $web web:3000;
    proxy_pass http://$web;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
