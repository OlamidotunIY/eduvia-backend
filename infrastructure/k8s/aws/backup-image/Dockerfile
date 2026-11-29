FROM ubuntu:22.04

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gzip \
    mysql-client \
    unzip \
    && ARCH="$(uname -m)" \
    && curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-${ARCH}.zip" -o /tmp/awscliv2.zip \
    && unzip -q /tmp/awscliv2.zip -d /tmp/awscli \
    && /tmp/awscli/aws/install \
    && rm -rf /tmp/awscliv2.zip /tmp/awscli /var/lib/apt/lists/*

COPY backup-mysql.sh /usr/local/bin/backup-mysql.sh
COPY restore-mysql.sh /usr/local/bin/restore-mysql.sh
RUN chmod +x /usr/local/bin/backup-mysql.sh /usr/local/bin/restore-mysql.sh

ENTRYPOINT ["/usr/local/bin/backup-mysql.sh"]
