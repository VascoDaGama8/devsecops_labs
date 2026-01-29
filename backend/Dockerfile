FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# system deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    gcc \
    libpq-dev \
 && rm -rf /var/lib/apt/lists/*

# copy only requirements first for better caching
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# copy project
COPY . /app

ENV UPLOAD_DIR=/app/ads/attachments
RUN mkdir -p $UPLOAD_DIR

EXPOSE 8006

CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8006"]
