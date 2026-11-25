# Servicio de voz (P15): voz a texto con Whisper (en la GPU NVIDIA si Docker la expone, compose.gpu.yaml; si no, en
# el procesador) y la voz de Cochi con Kokoro (en el procesador). Los modelos no van en la imagen: se montan desde
# modelos/ (fuera de git).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# espeak-ng: Kokoro lo usa para pasar el español a fonemas; también genera las frases de tests/test_modelo_real.py.
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng && rm -rf /var/lib/apt/lists/*

# PyTorch sin CUDA (Kokoro corre en el procesador): pesa mucho menos que el de GPU. Va aparte porque viene de su
# propio índice; requirements.txt lo da por instalado.
RUN pip install --root-user-action=ignore --index-url https://download.pytorch.org/whl/cpu torch==2.15.0+cpu

WORKDIR /code
COPY requirements.txt .
RUN pip install --root-user-action=ignore -r requirements.txt

# Donde pip deja las librerías de CUDA (cuBLAS y cuDNN), para que CTranslate2 las encuentre.
ENV LD_LIBRARY_PATH=/usr/local/lib/python3.12/site-packages/nvidia/cublas/lib:/usr/local/lib/python3.12/site-packages/nvidia/cudnn/lib

COPY . .
EXPOSE 8100
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8100", "--no-access-log"]
