# Servicio de voz (P15): voz a texto con Whisper. Corre en la GPU NVIDIA si Docker la expone (compose.gpu.yaml)
# y, si no, en el procesador. El modelo no va en la imagen: se monta desde modelos/ (fuera de git).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# espeak-ng solo genera frases sintéticas para la prueba con el modelo real (tests/test_modelo_real.py).
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng && rm -rf /var/lib/apt/lists/*

WORKDIR /code
COPY requirements.txt .
RUN pip install --root-user-action=ignore -r requirements.txt

# Donde pip deja las librerías de CUDA (cuBLAS y cuDNN), para que CTranslate2 las encuentre.
ENV LD_LIBRARY_PATH=/usr/local/lib/python3.12/site-packages/nvidia/cublas/lib:/usr/local/lib/python3.12/site-packages/nvidia/cudnn/lib

COPY . .
EXPOSE 8100
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8100", "--no-access-log"]
