// Mirrors the backend's Pydantic models (backend/timebender/api/app.py).
// Keep in sync by hand for now; generating these from OpenAPI is a later option.

export interface Health {
  status: "ok";
  version: string;
  vault_name: string;
}
