// Gerado por npm run contract:generate. Não editar manualmente.
// GenissonEmilio/pricewatch-backend@5571f4b8c1f8a4a030964797f2d5e4c4dba42540 / docs/openapi.yaml
// OpenAPI 3.1.0; API 1.0.0; SHA-256 944d3986a7f9ad7bbdf5c8dce97b59599774b534babb15156fc8ec5f90aaaf4e

export const operations = {
  "getHealth": {
    "path": "/health",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [],
    "body": null,
    "errors": {}
  },
  "getReadiness": {
    "path": "/health/ready",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [],
    "body": null,
    "errors": {
      "503": {
        "error": {
          "code": "SERVICE_UNAVAILABLE",
          "message": "Serviço temporariamente indisponível."
        }
      }
    }
  },
  "register": {
    "path": "/auth/register",
    "method": "POST",
    "authenticated": false,
    "success": [
      201
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/RegisterInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "409": {
        "error": {
          "code": "EMAIL_ALREADY_REGISTERED",
          "message": "E-mail já cadastrado."
        }
      },
      "429": {
        "error": {
          "code": "RATE_LIMITED",
          "message": "Aguarde antes de tentar novamente."
        }
      }
    }
  },
  "login": {
    "path": "/auth/login",
    "method": "POST",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/LoginInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "INVALID_CREDENTIALS",
          "message": "E-mail ou senha inválidos."
        }
      },
      "429": {
        "error": {
          "code": "RATE_LIMITED",
          "message": "Aguarde antes de tentar novamente."
        }
      }
    }
  },
  "refreshSession": {
    "path": "/auth/refresh",
    "method": "POST",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/RefreshTokenInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "INVALID_REFRESH_TOKEN",
          "message": "Sessão inválida. Faça login novamente."
        }
      },
      "429": {
        "error": {
          "code": "RATE_LIMITED",
          "message": "Aguarde antes de tentar novamente."
        }
      }
    }
  },
  "logout": {
    "path": "/auth/logout",
    "method": "POST",
    "authenticated": false,
    "success": [
      204
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/RefreshTokenInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "429": {
        "error": {
          "code": "RATE_LIMITED",
          "message": "Aguarde antes de tentar novamente."
        }
      }
    }
  },
  "getCurrentUser": {
    "path": "/users/me",
    "method": "GET",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [],
    "body": null,
    "errors": {
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      }
    }
  },
  "listAlerts": {
    "path": "/alerts",
    "method": "GET",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      },
      {
        "name": "status",
        "in": "query",
        "schema": {
          "$ref": "#/components/schemas/AlertStatus"
        },
        "example": "paused"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      }
    }
  },
  "createAlert": {
    "path": "/alerts",
    "method": "POST",
    "authenticated": true,
    "success": [
      201
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/CreateAlertInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      },
      "409": {
        "error": {
          "code": "ALERT_ALREADY_EXISTS",
          "message": "Já existe um alerta para este produto."
        }
      }
    }
  },
  "getAlert": {
    "path": "/alerts/{id}",
    "method": "GET",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "updateAlert": {
    "path": "/alerts/{id}",
    "method": "PATCH",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": {
      "$ref": "#/components/schemas/UpdateAlertInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "deleteAlert": {
    "path": "/alerts/{id}",
    "method": "DELETE",
    "authenticated": true,
    "success": [
      204
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "listNotifications": {
    "path": "/notifications",
    "method": "GET",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      },
      {
        "name": "read",
        "in": "query",
        "description": "Filtra lidas com true ou não lidas com false. Omitir para listar ambas.",
        "schema": {
          "type": "boolean"
        },
        "example": false
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      }
    }
  },
  "markNotificationRead": {
    "path": "/notifications/{id}/read",
    "method": "PATCH",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "registerPushDevice": {
    "path": "/devices",
    "method": "POST",
    "authenticated": true,
    "success": [
      200
    ],
    "parameters": [],
    "body": {
      "$ref": "#/components/schemas/PushDeviceRegistration"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "409": {
        "error": {
          "code": "CONFLICT",
          "message": "A operação conflita com o estado atual."
        }
      }
    }
  },
  "removePushDevice": {
    "path": "/devices/{id}",
    "method": "DELETE",
    "authenticated": true,
    "success": [
      204
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      }
    }
  },
  "listCategories": {
    "path": "/categories",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      }
    }
  },
  "listProducts": {
    "path": "/products",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      },
      {
        "name": "q",
        "in": "query",
        "description": "Busca por nome sem distinção de maiúsculas ou acentos, após aparar espaços.",
        "schema": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        },
        "example": "telefone"
      },
      {
        "name": "categoryId",
        "in": "query",
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "c0000000-0000-4000-8000-000000000001"
      },
      {
        "name": "minPriceCents",
        "in": "query",
        "description": "Limite inferior inclusivo, menor ou igual a maxPriceCents quando ambos são enviados.",
        "schema": {
          "$ref": "#/components/schemas/PriceCents"
        },
        "example": 150000
      },
      {
        "name": "maxPriceCents",
        "in": "query",
        "description": "Limite superior inclusivo.",
        "schema": {
          "$ref": "#/components/schemas/PriceCents"
        },
        "example": 200000
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      }
    }
  },
  "getProduct": {
    "path": "/products/{id}",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "listProductOffers": {
    "path": "/products/{id}/offers",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      },
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "listPriceHistory": {
    "path": "/products/{id}/price-history",
    "method": "GET",
    "authenticated": false,
    "success": [
      200
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      },
      {
        "name": "page",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647,
          "default": 1
        },
        "example": 1
      },
      {
        "name": "pageSize",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 50,
          "default": 20
        },
        "example": 20
      },
      {
        "name": "days",
        "in": "query",
        "schema": {
          "type": "integer",
          "enum": [
            30,
            60,
            90
          ],
          "default": 30
        },
        "example": 60
      },
      {
        "name": "offerId",
        "in": "query",
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "b0000000-0000-4000-8000-000000000001"
      }
    ],
    "body": null,
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      }
    }
  },
  "createPriceSnapshot": {
    "path": "/admin/offers/{id}/price-snapshots",
    "method": "POST",
    "authenticated": true,
    "success": [
      200,
      201
    ],
    "parameters": [
      {
        "name": "id",
        "in": "path",
        "required": true,
        "schema": {
          "$ref": "#/components/schemas/Uuid"
        },
        "example": "a0000000-0000-4000-8000-000000000001"
      },
      {
        "name": "Idempotency-Key",
        "in": "header",
        "required": true,
        "schema": {
          "type": "string",
          "pattern": "^[A-Za-z0-9._:-]{1,128}$"
        },
        "example": "support-20261205-a1"
      }
    ],
    "body": {
      "$ref": "#/components/schemas/SnapshotInput"
    },
    "errors": {
      "400": {
        "error": {
          "code": "VALIDATION_ERROR",
          "message": "Revise os dados enviados."
        }
      },
      "401": {
        "error": {
          "code": "UNAUTHORIZED",
          "message": "Autenticação necessária."
        }
      },
      "403": {
        "error": {
          "code": "FORBIDDEN",
          "message": "Acesso negado."
        }
      },
      "404": {
        "error": {
          "code": "NOT_FOUND",
          "message": "Recurso não encontrado."
        }
      },
      "409": {
        "error": {
          "code": "IDEMPOTENCY_CONFLICT",
          "message": "A chave já foi usada com outro conteúdo."
        }
      },
      "503": {
        "error": {
          "code": "SERVICE_UNAVAILABLE",
          "message": "Serviço temporariamente indisponível."
        }
      }
    }
  }
} as const;
