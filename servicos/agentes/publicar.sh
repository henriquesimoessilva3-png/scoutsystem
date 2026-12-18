#!/bin/bash
# Publica a busca de agentes na web (Cloud Run, projeto scout-system-2026). Rodar no Cloud Shell:
#   git clone -q https://github.com/henriquesimoessilva3-png/scoutsystem && cd scoutsystem/servicos/agentes && bash publicar.sh
set -e
PROJ=scout-system-2026; REG=southamerica-east1; SVC=agentes-bfr
gcloud config set project $PROJ -q
NUM=$(gcloud projects describe $PROJ --format='value(projectNumber)'); SA="${NUM}-compute@developer.gserviceaccount.com"
gcloud secrets add-iam-policy-binding anthropic-key --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor -q >/dev/null
gcloud run deploy $SVC --source . --region $REG -q --allow-unauthenticated \
  --memory 512Mi --cpu 1 --timeout 180 --min-instances 0 --max-instances 2 \
  --set-env-vars "IA_MODEL=${IA_MODEL:-claude-sonnet-5}" --set-secrets "ANTHROPIC_API_KEY=anthropic-key:latest"
echo "ENDERECO: $(gcloud run services describe $SVC --region $REG --format='value(status.url)')"
