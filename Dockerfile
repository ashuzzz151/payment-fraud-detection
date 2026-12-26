FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/ ./src/
COPY static/ ./static/
COPY images/ ./images/
COPY models/model.bin ./models/model.bin

EXPOSE 8000

CMD uvicorn src.predict:app --host 0.0.0.0 --port ${PORT:-8000}
