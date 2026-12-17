FROM php:8.4-cli-alpine
RUN apk add --no-cache bash git unzip libzip-dev oniguruma-dev libxml2-dev curl-dev postgresql-dev icu-dev \
    && docker-php-ext-install pdo_pgsql pdo_sqlite mbstring xml zip bcmath curl
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html
COPY . .
RUN mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache database \
    && composer install --no-interaction --prefer-dist --no-progress \
    && chmod -R 777 storage bootstrap/cache
EXPOSE 8000
CMD ["sh", "-c", "[ -f .env ] || cp .env.example .env; if ! grep -q '^APP_KEY=base64:' .env; then php artisan key:generate --force; fi; php artisan migrate --seed --force && php artisan serve --host=0.0.0.0 --port=8000"]
