from Src.utils.azure_config import get_azure_settings

endpoint, api_key = get_azure_settings()

print("Endpoint loaded:", bool(endpoint))
print("API key loaded:", bool(api_key))