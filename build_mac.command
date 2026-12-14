#!/bin/bash
set -e

cd "$(dirname "$0")"

echo "========================================================"
echo "     LOYUS SIGNATURE - CREATION DE L'APP MAC (.DMG)"
echo "========================================================"
echo ""
echo "1. Verification de Node.js..."
node -v
echo ""

if [ ! -d "node_modules" ]; then
  echo "2. Installation des dependances (npm install)..."
  npm install
  echo ""
fi

echo "3. Compilation Vite + Electron Builder (.dmg)..."
npm run build:mac

echo ""
echo "========================================================"
echo "   SUCCES ! Fichier .dmg disponible dans dist-electron/"
echo "========================================================"
