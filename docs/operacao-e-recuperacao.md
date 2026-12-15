# Operação, Deploy na AWS e Recuperação

## 1. Provisionamento na AWS (EC2 Ubuntu)

1. Crie uma instância **EC2 Ubuntu 24.04 LTS** (ex.: `t3.small` ou `t3.micro` com swap de 2 GB).
2. No **Security Group** da EC2, libere apenas:
   - **TCP 80** (`0.0.0.0/0`) — desafio Let's Encrypt e redirecionamento para HTTPS
   - **TCP 443** (`0.0.0.0/0`) — tráfego HTTPS público pelo Nginx
   - **TCP 22** (apenas seu IP administrativo) — SSH e túnel para Grafana/Prometheus
3. Aponte o registro **DNS A** do domínio para o **Elastic IP** da instância.
4. Na EC2, instale Docker e Docker Compose v2, clone o repositório em `~/taskFlow` e crie o `.env` a partir de `.env.docker.example`.
5. Gere `nginx/prod.conf` substituindo `${DOMAIN}`:
   ```sh
   envsubst '${DOMAIN}' < nginx/prod.conf.template > nginx/prod.conf
   ```

## 2. Certificado HTTPS com Let's Encrypt

Com a porta 80 livre antes de subir o Nginx em modo produção (ou usando `--webroot`):

```sh
sudo apt-get update && sudo apt-get install -y certbot
sudo certbot certonly --standalone -d seu-dominio.com
```

Para renovação automática com reload do Nginx:

```sh
sudo certbot renew --deploy-hook "docker compose -f ~/taskFlow/docker-compose.yml -f ~/taskFlow/docker-compose.prod.yml exec -T nginx nginx -s reload"
```

## 3. Acesso ao Grafana e Prometheus

As portas `3001` (Grafana) e `9090` (Prometheus) ficam vinculadas apenas a `127.0.0.1` na EC2. Acesse via túnel SSH:

```sh
ssh -i sua-chave.pem -L 3001:127.0.0.1:3001 -L 9090:127.0.0.1:9090 ubuntu@SEU_IP_EC2
```

Depois abra `http://localhost:3001` no navegador local.

## 4. Rollback de imagens

Para voltar a uma versão anterior publicada no GHCR:

1. No GitHub Actions, execute o workflow **Deploy** manualmente (`workflow_dispatch`) informando o `image_tag` (SHA do commit anterior), **ou** na EC2:
   ```sh
   cd ~/taskFlow
   IMAGE_TAG=<SHA_ANTERIOR> docker compose -f docker-compose.yml -f docker-compose.prod.yml pull backend frontend
   IMAGE_TAG=<SHA_ANTERIOR> docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --remove-orphans
   ```

## 5. Backup e restauração do PostgreSQL

Antes de migrações críticas, gere um backup:

```sh
./scripts/backup-db.sh
```

Para restaurar um backup em caso de falha:

```sh
./scripts/restore-db.sh backups/taskflow_YYYYMMDDTHHMMSSZ.sql.gz
```
