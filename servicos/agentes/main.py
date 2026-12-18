"""Busca do agente (empresário) de um jogador na web — Scout System / Lista de Observação.
Pedido do Brunno (18/12/2026): além do Transfermarkt, procurar como no Google
("nome do jogador + time + agente") e trazer o nome da pessoa ou empresa.
Só atende quem está logado no Scout System com e-mail liberado (acesso/emails no Firebase).
A chave da IA fica no Secret Manager (anthropic-key); nunca vai para o site."""
import json, os, re, urllib.request, urllib.parse
from flask import Flask, request, jsonify
from google.oauth2 import id_token
from google.auth.transport import requests as greq

PROJ = "scout-system-2026"
RTDB = "https://scout-system-2026-default-rtdb.firebaseio.com"
ORIGENS = {"https://henriquesimoessilva3-png.github.io"}
MODELO = os.environ.get("IA_MODEL", "claude-sonnet-5")
app = Flask(__name__)
_req = greq.Request()


def _cors(r):
    o = request.headers.get("Origin", "")
    if o in ORIGENS:
        r.headers["Access-Control-Allow-Origin"] = o
        r.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        r.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        r.headers["Vary"] = "Origin"
    return r


app.after_request(_cors)


def _liberado(tok):
    info = id_token.verify_firebase_token(tok, _req, audience=PROJ)
    em = (info or {}).get("email", "").lower()
    if not em or not info.get("email_verified"):
        return None
    k = urllib.parse.quote(em.replace(".", ","), safe="")
    with urllib.request.urlopen(f"{RTDB}/acesso/emails/{k}.json?auth={tok}", timeout=10) as r:
        return em if json.loads(r.read() or b"null") else None


PROMPT = """Você é um assistente de scouting de futebol. Descubra quem é o AGENTE (empresário, representante ou agência) que representa HOJE este jogador:

Jogador: {nome}
Nome completo: {completo}
Clube atual: {clube}
Idade: {idade}

Faça várias buscas, até achar (como uma pessoa faria no Google), por exemplo:
- "{nome} {clube} agente" e "{nome} {clube} empresário"
- "{completo} representante" / "agencia de representación" / "agent"
- o perfil do jogador no Transfermarkt (campo "Agente do jogador"/"Empresários") e em sites como Sofascore, AiScore, Zerozero
- notícias de "novo empresário", "staff", "assina com", "passa a ser agenciado"
Confira que é o jogador certo (clube, idade/posição) — há muitos homônimos.
Prefira a informação mais recente (notícia de troca de empresário vale mais que perfil antigo).
Se achar a agência e também o nome do empresário dono dela, traga os dois: "AGÊNCIA (Nome da pessoa)".
Responda SÓ com um JSON, sem mais nada:
{{"agente": "nome da agência ou pessoa (ex.: LINK SPORTS (André Cury))" ou null se não achou com segurança,
  "fonte": "site principal onde achou", "url": "link", "confianca": "alta" | "media" | "baixa",
  "obs": "até 15 palavras, ex.: trocou de empresário em jul/2026"}}"""


def _ia(j):
    corpo = {
        "model": MODELO, "max_tokens": 1500,
        "tools": [{"type": "web_search_20250305", "name": "web_search", "max_uses": 8}],
        "messages": [{"role": "user", "content": PROMPT.format(
            nome=j.get("nome", ""), completo=j.get("nomeCompleto") or "-",
            clube=j.get("clube") or "-", idade=j.get("idade") or "-")}],
    }
    rq = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(corpo).encode(),
                                headers={"x-api-key": os.environ["ANTHROPIC_API_KEY"],
                                         "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(rq, timeout=120) as r:
        resp = json.loads(r.read())
    txt = "".join(b.get("text", "") for b in resp.get("content", []) if b.get("type") == "text")
    m = re.search(r"\{[\s\S]*\}", txt)
    out = json.loads(m.group(0)) if m else {}
    ag = (out.get("agente") or "").strip()
    if not ag or ag.lower() in ("null", "none", "-") or out.get("confianca") == "baixa":
        out["agente"] = None
    return out


@app.route("/agente", methods=["POST", "OPTIONS"])
def agente():
    if request.method == "OPTIONS":
        return ("", 204)
    tok = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    try:
        if not tok or not _liberado(tok):
            return jsonify(erro="sem acesso"), 403
    except Exception:
        return jsonify(erro="login inválido"), 401
    j = request.get_json(silent=True) or {}
    if not j.get("nome"):
        return jsonify(erro="faltou o nome"), 400
    try:
        return jsonify(_ia(j))
    except Exception as e:
        return jsonify(erro=f"busca falhou: {type(e).__name__}"), 502


@app.get("/")
def ok():
    return "agentes-bfr ok"
