.PHONY: dev secrets-check help

# Dev secrets come from Infisical, not .env files. A plain `npm run dev`
# receives no AUTH_* variables, so every OAuth provider reports
# "not configured". Always start the dev server through this target.
DC := infisical secrets-manager run --env=dev --

INFISICAL_CHECK = command -v infisical >/dev/null 2>&1 || { echo "infisical CLI is required; see README"; exit 1; }
SECRETS_CHECK   = $(DC) bash -c 'test -n "$$AUTH_SECRET" && test -n "$$AUTH_GOOGLE_ID" && test -n "$$AUTH_GOOGLE_SECRET" && echo "Infisical secrets OK"'

help:
	@echo "JiffyCRM UI"
	@echo ""
	@echo "Usage:"
	@echo "  make dev           Start the dev server with Infisical dev secrets (http://localhost:3000)"
	@echo "  make secrets-check Verify the required Infisical secrets are available"

dev:
	$(INFISICAL_CHECK)
	$(DC) npm run dev

secrets-check:
	$(SECRETS_CHECK)
