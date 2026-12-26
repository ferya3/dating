FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --ignore-platform-reqs
COPY . .
RUN composer dump-autoload --no-dev --optimize --no-scripts

# Ubuntu's own PHP 8.3: the extensions, PECL redis included, get security updates with the base image.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates php8.3-fpm php8.3-cli php8.3-pgsql php8.3-redis php8.3-gd php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip php8.3-bcmath php8.3-intl php8.3-opcache \
    && rm -rf /var/lib/apt/lists/* && ln -s /usr/sbin/php-fpm8.3 /usr/local/bin/php-fpm
COPY docker/php.ini /etc/php/8.3/fpm/conf.d/99-noble.ini
COPY docker/php.ini /etc/php/8.3/cli/conf.d/99-noble.ini
COPY docker/fpm.conf /etc/php/8.3/fpm/pool.d/www.conf
WORKDIR /srv/noble
COPY --from=vendor /app /srv/noble
# Not production: that would, rightly, refuse to start without real providers.
RUN APP_ENV=build php artisan package:discover --ansi \
    && mkdir -p storage/app/media storage/framework/cache/data storage/framework/views storage/framework/sessions storage/logs \
    && chown -R www-data:www-data storage bootstrap/cache
USER www-data
EXPOSE 9000
CMD ["php-fpm", "--nodaemonize", "--fpm-config", "/etc/php/8.3/fpm/php-fpm.conf"]
