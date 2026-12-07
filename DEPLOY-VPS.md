# Host on the VPS next to Fuel Allowance

The VPS already runs Fuel Allowance in `/opt/fuel-allowance`, and its Caddy owns ports 80 and 443. This app runs beside it: Caddy gets a second HTTPS address and forwards it to this app over Fuel's Docker network. Fuel keeps working as before.

Address used below: `https://prpo.51-79-220-220.sslip.io` (sslip.io turns the name into the server's IP, so no DNS setup is needed). Use your own domain instead if you have one.

## 1. Get the code (on the VPS, as root or with sudo)

The repository is private, so git asks for your GitHub username and a personal access token (GitHub → Settings → Developer settings → Fine-grained tokens, read-only access to `prpo-approval` contents).

```sh
git clone -b claude/prpo-prototype https://github.com/davidboy49/prpo-approval.git /opt/prpo-approval
cd /opt/prpo-approval
```

## 2. Settings

```sh
docker network ls | grep fuel     # note the name, normally fuel-allowance_default
MOCKPW=$(openssl rand -hex 12)
cat > .env <<ENV
COMPOSE_FILE=docker-compose.yml:docker-compose.vps.yml
FUEL_NETWORK=fuel-allowance_default
APP_BIND=127.0.0.1:3100
COOKIE_SECURE=true
SESSION_SECRET=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 16)
ANAJAK_PASSWORD=$MOCKPW
MOCK_ANAJAK_PASSWORD=$MOCKPW
ENV
```

While the built-in mock SAP API is used, `ANAJAK_PASSWORD` and `MOCK_ANAJAK_PASSWORD` must match.

## 3. Start it and load demo data

```sh
docker compose up -d --build
docker compose run --rm setup      # tables + demo users + mock SAP drafts (wipes app data)
curl -s localhost:3100/api/health   # should print ok
```

## 4. Add the address to Fuel's Caddy

```sh
cd /opt/fuel-allowance
cat >> deploy/Caddyfile <<'CADDY'

prpo.51-79-220-220.sslip.io {
	encode gzip
	reverse_proxy prpo-app:3000
}
CADDY
docker compose restart caddy
docker compose logs --tail 30 caddy   # look for "certificate obtained successfully"
```

Open `https://prpo.51-79-220-220.sslip.io` and sign in as `finance` / `demo1234`.

## Before showing it to anyone

The demo accounts all use `demo1234` and the site is on the internet. Change the passwords in Admin → Users (or My account), or remove the accounts you don't need.

## Update

```sh
cd /opt/prpo-approval && git pull && docker compose up -d --build
```

Do not run `setup` again after people use it: it wipes the app data.

## Notes

- `git pull` in `/opt/fuel-allowance` keeps the added Caddy block, as long as Fuel's Caddyfile itself doesn't change upstream.
- If the certificate fails, it is usually the shared sslip.io rate limit. Wait an hour or use your own domain (an A record pointing at the server) and put that name in the Caddy block.
- Data lives in the `pgdata` Docker volume. Backup: `docker compose exec db pg_dump -U prpo prpo > prpo-$(date +%F).sql`.
