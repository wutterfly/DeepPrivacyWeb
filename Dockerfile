FROM python:3.14-slim

WORKDIR /app

# git is required to install pip dependencies served from GitHub repos
RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

RUN pip install --upgrade pip

# install CPU-only PyTorch first, pinned to the SAME constraint the analyzer
# requires (torch~=2.10.0), so the installed CPU wheel satisfies it and pip
# never re-resolves torch to the multi-GB CUDA wheel from PyPI
RUN pip install --no-cache-dir "torch~=2.10.0" --index-url https://download.pytorch.org/whl/cpu

RUN pip install --no-cache-dir -r requirements.txt

RUN python -m playwright install --with-deps chromium

COPY ./app.py ./app.py

COPY ./src ./src

COPY ./static ./static

RUN mkdir -p /data

EXPOSE 8000

ENTRYPOINT ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
