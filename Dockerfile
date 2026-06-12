FROM mcr.microsoft.com/playwright/python:v1.60.0-noble

WORKDIR /app

# git is required to install pip dependencies served from GitHub repos
RUN apt-get update && \
    apt-get install -y git && \
    rm -rf /var/lib/apt/lists/*


COPY requirements.txt .

RUN pip install --upgrade pip

# install CPU-only PyTorch first, pinned to the SAME constraint the analyzer
# requires (torch~=2.10.0), so the installed CPU wheel satisfies it and pip
# never re-resolves torch to the multi-GB CUDA wheel from PyPI
RUN pip install --no-cache-dir "torch~=2.10.0" --index-url https://download.pytorch.org/whl/cpu

RUN pip install --no-cache-dir -r requirements.txt

RUN playwright install --with-deps chromium
#RUN python -m playwright install chromium

COPY ./app.py ./app.py

COPY ./src ./src

COPY ./static ./static

RUN mkdir -p /data

COPY start.sh start.sh

RUN sed -i 's/\r//' start.sh && chmod +x start.sh

EXPOSE 8000

CMD ["bash", "start.sh"]
