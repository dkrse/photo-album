FROM python:3.11-slim-bookworm

WORKDIR /app

# Inštalácia systémových závislostí pre ARM64
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    postgresql-client \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Kopírovanie requirements
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Kopírovanie aplikácie
COPY . .

# Vytvorenie adresárov
RUN mkdir -p data/photos logs

# Exponovanie portu
EXPOSE 5102

# Spustenie s Gunicorn - optimalizované pre 2 CPU
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5102"]
