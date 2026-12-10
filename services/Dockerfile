FROM python:3.12-slim
WORKDIR /services
RUN pip install uv
COPY requirements.txt .
RUN uv pip install --system -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app","--reload", "--host", "0.0.0.0", "--port", "8000"]
