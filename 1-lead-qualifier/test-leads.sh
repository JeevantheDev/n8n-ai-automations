#!/bin/sh
# Usage: ./test-leads.sh http://localhost:5678/webhook-test/lead-intake
URL=${1:-http://localhost:5678/webhook-test/lead-intake}

echo "--- Hot lead"
curl -s -X POST "$URL" -H "Content-Type: application/json" -d '{"name":"Priya Shah","email":"priya@brightcart.io","company":"BrightCart","message":"We need a customer support chatbot on our Shopify store trained on our FAQ. Budget around $4,000, want it live before end of January."}'
echo; echo "--- Warm lead (no budget, no timeline)"
curl -s -X POST "$URL" -H "Content-Type: application/json" -d '{"name":"Tom Becker","email":"tom@beckerlaw.de","company":"Becker Law","message":"Interested in automating how we sort incoming client emails. Can you tell me more about how this works?"}'
echo; echo "--- Cold / spam"
curl -s -X POST "$URL" -H "Content-Type: application/json" -d '{"name":"SEO Pro","email":"rank1@seo-fast.biz","company":"","message":"We can get your website to page 1 of Google in 7 days guaranteed!!!"}'
echo; echo "--- Bad email (goes to needs_review)"
curl -s -X POST "$URL" -H "Content-Type: application/json" -d '{"name":"Raj","email":"raj-at-gmail","company":"Raj Foods","message":"Need an ordering app"}'
echo
