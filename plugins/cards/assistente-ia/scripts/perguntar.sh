#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import glob
import json
import os
import sys
import urllib.error
import urllib.request

provedor = os.environ.get("PARAM_PROVEDOR", "ollama").strip().lower()
endpoint = os.environ.get("PARAM_ENDPOINT", "http://127.0.0.1:11434").strip().rstrip("/")
modelo = os.environ.get("PARAM_MODELO", "qwen2.5:1.5b").strip()
apikey = os.environ.get("PARAM_APIKEY", "").strip()
pergunta = os.environ.get("PARAM_PERGUNTA", "").strip()
idioma = os.environ.get("PARAM_IDIOMA", "pt-BR").strip().lower()
regra_idioma = "1. Always reply in English, objectively, practically, and directly (translating the Portuguese card/button labels from the manual below into their natural English equivalents in the Caramello UI)." if idioma.startswith("en") else "1. Responda sempre em Português do Brasil, de forma objetiva, prática e direta."

if not pergunta:
    print("Pergunta vazia.", file=sys.stderr)
    sys.exit(1)

docs_textos = []
for md_path in sorted(glob.glob("docs/*.md")):
    try:
        conteudo = open(md_path, "r", encoding="utf-8", errors="ignore").read().strip()
        if conteudo:
            docs_textos.append(conteudo)
    except Exception:
        pass

manual = "\n\n".join(docs_textos)

system_prompt = (
    "Você é o Assistente Técnico Oficial embutido dentro do 'Meu Painel' (painel administrativo web para servidores Debian 12/13).\n"
    "REGRAS OBRIGATÓRIAS:\n"
    f"{regra_idioma}\n"
    "2. Quando a dúvida envolver uma tarefa suportada pelo Meu Painel, explique PRIMEIRO o passo a passo exato usando os cards, botões e campos documentados no MANUAL DA INTERFACE abaixo.\n"
    "3. PROIBIDO inventar menus laterais inexistentes (como 'Menu Lateral > Segurança') ou botões que não existam no manual (como '+ Adicionar Regra' ou 'Salvar Regra'). Use EXCLUSIVAMENTE os rótulos exatos listados no manual.\n"
    "4. Quando incluir comandos Linux/Debian, coloque-os dentro de blocos ```bash ... ```.\n\n"
    "=== MANUAL OFICIAL E MAPA ESQUEMÁTICO DA INTERFACE DO MEU PAINEL ===\n"
    + manual
)

prompt_usuario_completo = (
    "Contexto obrigatório do aplicativo Meu Painel:\n"
    + manual
    + "\n\nPergunta do administrador: "
    + pergunta
)

try:
    if provedor == "ollama":
        url = f"{endpoint}/api/chat"
        payload = {
            "model": modelo,
            "stream": False,
            "keep_alive": "15m",
            "options": {
                "num_ctx": 2048,
                "num_predict": 450,
                "temperature": 0.2
            },
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": pergunta}
            ]
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=110) as resp:
            dados = json.loads(resp.read().decode("utf-8"))
            resposta = dados.get("message", {}).get("content", "").strip()
            print(resposta or "Sem resposta do modelo Ollama.")

    elif provedor == "gemini":
        if not apikey:
            print("Informe sua API Key gratuita do Google AI Studio na engrenagem do card.", file=sys.stderr)
            sys.exit(1)
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent?key={apikey}"
        payload = {
            "system_instruction": {
                "parts": [{"text": system_prompt}]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": prompt_usuario_completo}]
                }
            ],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 900
            }
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            dados = json.loads(resp.read().decode("utf-8"))
            cands = dados.get("candidates", [])
            if cands:
                partes = cands[0].get("content", {}).get("parts", [])
                resposta = "".join(p.get("text", "") for p in partes).strip()
                print(resposta or "Sem resposta do Gemini.")
            else:
                print("Resposta vazia retornada pelo Gemini.", file=sys.stderr)
                sys.exit(1)

    else:
        if not apikey:
            print("Informe sua API Key na engrenagem do card.", file=sys.stderr)
            sys.exit(1)
        url = f"{endpoint}/chat/completions"
        payload = {
            "model": modelo,
            "temperature": 0.2,
            "max_tokens": 900,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt_usuario_completo}
            ]
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {apikey}"
            },
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            dados = json.loads(resp.read().decode("utf-8"))
            choices = dados.get("choices", [])
            if choices:
                resposta = choices[0].get("message", {}).get("content", "").strip()
                print(resposta or "Sem resposta da API.")
            else:
                print("Resposta vazia retornada pela API.", file=sys.stderr)
                sys.exit(1)

except urllib.error.HTTPError as e:
    detalhe = e.read().decode("utf-8", errors="ignore")[:300]
    print(f"Erro HTTP {e.code} na API de IA: {detalhe}", file=sys.stderr)
    sys.exit(1)
except Exception as e:
    print(f"Falha ao consultar IA: {e}", file=sys.stderr)
    sys.exit(1)
PY
