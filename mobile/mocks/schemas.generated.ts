// Gerado por npm run contract:generate. Não editar manualmente.
// GenissonEmilio/pricewatch-backend@5571f4b8c1f8a4a030964797f2d5e4c4dba42540 / docs/openapi.yaml
// OpenAPI 3.1.0; API 1.0.0; SHA-256 944d3986a7f9ad7bbdf5c8dce97b59599774b534babb15156fc8ec5f90aaaf4e

export const schemas = {
  "Uuid": {
    "type": "string",
    "format": "uuid"
  },
  "UtcDateTime": {
    "type": "string",
    "format": "date-time",
    "pattern": "Z$"
  },
  "PriceCents": {
    "type": "integer",
    "minimum": 1,
    "maximum": 2147483647
  },
  "AmountCents": {
    "type": "integer",
    "minimum": 0,
    "maximum": 2147483647
  },
  "Currency": {
    "type": "string",
    "pattern": "^[A-Z]{3}$",
    "description": "Código de moeda ISO 4217 preservado da fonte. Apenas BRL é comparado no MVP."
  },
  "HttpsUrl": {
    "type": "string",
    "format": "uri",
    "pattern": "^https://",
    "maxLength": 2048
  },
  "ErrorEnvelope": {
    "type": "object",
    "required": [
      "error"
    ],
    "additionalProperties": false,
    "properties": {
      "error": {
        "type": "object",
        "required": [
          "code",
          "message"
        ],
        "additionalProperties": false,
        "properties": {
          "code": {
            "type": "string",
            "pattern": "^[A-Z][A-Z0-9_]*$"
          },
          "message": {
            "type": "string",
            "minLength": 1
          },
          "fields": {
            "type": "array",
            "minItems": 1,
            "items": {
              "type": "object",
              "required": [
                "field",
                "message"
              ],
              "additionalProperties": false,
              "properties": {
                "field": {
                  "type": "string",
                  "minLength": 1
                },
                "message": {
                  "type": "string",
                  "minLength": 1
                }
              }
            }
          }
        }
      }
    }
  },
  "Pagination": {
    "type": "object",
    "required": [
      "page",
      "pageSize",
      "total"
    ],
    "additionalProperties": false,
    "properties": {
      "page": {
        "type": "integer",
        "minimum": 1,
        "maximum": 2147483647
      },
      "pageSize": {
        "type": "integer",
        "minimum": 1,
        "maximum": 50
      },
      "total": {
        "type": "integer",
        "minimum": 0,
        "maximum": 9007199254740991
      }
    }
  },
  "Email": {
    "type": "string",
    "format": "email",
    "maxLength": 254
  },
  "Password": {
    "type": "string",
    "format": "password",
    "minLength": 12,
    "maxLength": 128,
    "writeOnly": true
  },
  "RegisterInput": {
    "type": "object",
    "required": [
      "name",
      "email",
      "password"
    ],
    "additionalProperties": false,
    "properties": {
      "name": {
        "type": "string",
        "minLength": 2,
        "maxLength": 120
      },
      "email": {
        "$ref": "#/components/schemas/Email"
      },
      "password": {
        "$ref": "#/components/schemas/Password"
      }
    }
  },
  "LoginInput": {
    "type": "object",
    "required": [
      "email",
      "password"
    ],
    "additionalProperties": false,
    "properties": {
      "email": {
        "$ref": "#/components/schemas/Email"
      },
      "password": {
        "type": "string",
        "format": "password",
        "minLength": 1,
        "maxLength": 128,
        "writeOnly": true
      }
    }
  },
  "RefreshToken": {
    "type": "string",
    "minLength": 32,
    "maxLength": 512,
    "pattern": "^[A-Za-z0-9_-]+$"
  },
  "RefreshTokenInput": {
    "type": "object",
    "required": [
      "refreshToken"
    ],
    "additionalProperties": false,
    "properties": {
      "refreshToken": {
        "$ref": "#/components/schemas/RefreshToken"
      }
    }
  },
  "User": {
    "type": "object",
    "required": [
      "id",
      "name",
      "email",
      "role"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "name": {
        "type": "string",
        "minLength": 2,
        "maxLength": 120
      },
      "email": {
        "$ref": "#/components/schemas/Email"
      },
      "role": {
        "type": "string",
        "enum": [
          "consumer",
          "admin"
        ]
      }
    }
  },
  "Session": {
    "type": "object",
    "required": [
      "user",
      "accessToken",
      "refreshToken",
      "tokenType",
      "expiresIn",
      "refreshExpiresAt"
    ],
    "additionalProperties": false,
    "properties": {
      "user": {
        "$ref": "#/components/schemas/User"
      },
      "accessToken": {
        "type": "string",
        "minLength": 1
      },
      "refreshToken": {
        "$ref": "#/components/schemas/RefreshToken"
      },
      "tokenType": {
        "const": "Bearer"
      },
      "expiresIn": {
        "type": "integer",
        "minimum": 1,
        "description": "Segundos de validade do access token."
      },
      "refreshExpiresAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      }
    }
  },
  "AlertStatus": {
    "type": "string",
    "enum": [
      "active",
      "paused"
    ]
  },
  "CreateAlertInput": {
    "type": "object",
    "required": [
      "productId",
      "targetPriceCents"
    ],
    "additionalProperties": false,
    "properties": {
      "productId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "targetPriceCents": {
        "$ref": "#/components/schemas/PriceCents"
      }
    }
  },
  "UpdateAlertInput": {
    "type": "object",
    "minProperties": 1,
    "additionalProperties": false,
    "properties": {
      "targetPriceCents": {
        "$ref": "#/components/schemas/PriceCents"
      },
      "status": {
        "$ref": "#/components/schemas/AlertStatus"
      }
    }
  },
  "Alert": {
    "type": "object",
    "required": [
      "id",
      "productId",
      "targetPriceCents",
      "currency",
      "status",
      "lastTriggeredAt",
      "createdAt",
      "updatedAt"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "productId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "targetPriceCents": {
        "$ref": "#/components/schemas/PriceCents"
      },
      "currency": {
        "const": "BRL"
      },
      "status": {
        "$ref": "#/components/schemas/AlertStatus"
      },
      "lastTriggeredAt": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/UtcDateTime"
          },
          {
            "type": "null"
          }
        ]
      },
      "createdAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "updatedAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      }
    }
  },
  "Notification": {
    "type": "object",
    "required": [
      "id",
      "type",
      "alertId",
      "productId",
      "offerId",
      "priceCents",
      "targetPriceCents",
      "currency",
      "observedAt",
      "createdAt",
      "readAt"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "type": {
        "const": "price_target_reached"
      },
      "alertId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "productId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "offerId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "priceCents": {
        "$ref": "#/components/schemas/PriceCents"
      },
      "targetPriceCents": {
        "$ref": "#/components/schemas/PriceCents"
      },
      "currency": {
        "const": "BRL"
      },
      "observedAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "createdAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "readAt": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/UtcDateTime"
          },
          {
            "type": "null"
          }
        ]
      }
    }
  },
  "ReadNotification": {
    "allOf": [
      {
        "$ref": "#/components/schemas/Notification"
      },
      {
        "properties": {
          "readAt": {
            "$ref": "#/components/schemas/UtcDateTime"
          }
        }
      }
    ]
  },
  "PushDeviceRegistration": {
    "type": "object",
    "required": [
      "expoPushToken",
      "platform"
    ],
    "additionalProperties": false,
    "properties": {
      "expoPushToken": {
        "type": "string",
        "writeOnly": true,
        "maxLength": 255,
        "pattern": "^(Exponent|Expo)PushToken\\[[A-Za-z0-9_-]{1,236}\\]$"
      },
      "platform": {
        "type": "string",
        "enum": [
          "android",
          "ios"
        ]
      }
    }
  },
  "PushDeviceEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "object",
        "required": [
          "id"
        ],
        "additionalProperties": false,
        "properties": {
          "id": {
            "$ref": "#/components/schemas/Uuid"
          }
        }
      }
    }
  },
  "Category": {
    "type": "object",
    "required": [
      "id",
      "name"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 120
      }
    }
  },
  "Product": {
    "type": "object",
    "required": [
      "id",
      "name",
      "brand",
      "imageUrl",
      "categoryId",
      "variantAttributes",
      "lowestEligiblePrice"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 240
      },
      "brand": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 120
      },
      "imageUrl": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/HttpsUrl"
          },
          {
            "type": "null"
          }
        ]
      },
      "categoryId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "variantAttributes": {
        "type": "object",
        "additionalProperties": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        }
      },
      "lowestEligiblePrice": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/LowestEligiblePrice"
          },
          {
            "type": "null"
          }
        ]
      }
    }
  },
  "LowestEligiblePrice": {
    "type": "object",
    "required": [
      "offerId",
      "priceCents",
      "currency",
      "observedAt",
      "validUntil"
    ],
    "additionalProperties": false,
    "properties": {
      "offerId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "priceCents": {
        "$ref": "#/components/schemas/PriceCents"
      },
      "currency": {
        "const": "BRL"
      },
      "observedAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "validUntil": {
        "$ref": "#/components/schemas/UtcDateTime"
      }
    }
  },
  "Seller": {
    "type": "object",
    "required": [
      "id",
      "name"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 160
      }
    }
  },
  "Source": {
    "type": "object",
    "required": [
      "code",
      "name"
    ],
    "additionalProperties": false,
    "properties": {
      "code": {
        "type": "string",
        "pattern": "^[a-z][a-z0-9_-]{0,63}$"
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 160
      }
    }
  },
  "Shipping": {
    "oneOf": [
      {
        "type": "object",
        "required": [
          "status"
        ],
        "additionalProperties": false,
        "properties": {
          "status": {
            "const": "unknown"
          }
        }
      },
      {
        "type": "object",
        "required": [
          "status",
          "amountCents",
          "totalCents",
          "deliveryScope"
        ],
        "additionalProperties": false,
        "properties": {
          "status": {
            "const": "quoted"
          },
          "amountCents": {
            "$ref": "#/components/schemas/AmountCents"
          },
          "totalCents": {
            "$ref": "#/components/schemas/PriceCents"
          },
          "deliveryScope": {
            "type": "string",
            "minLength": 1,
            "maxLength": 240
          }
        }
      }
    ]
  },
  "Availability": {
    "type": "string",
    "enum": [
      "in_stock",
      "out_of_stock",
      "unknown"
    ]
  },
  "ObservationTimeBasis": {
    "type": "string",
    "enum": [
      "provider",
      "fetched"
    ]
  },
  "Observation": {
    "type": "object",
    "required": [
      "priceCents",
      "currency",
      "shipping",
      "availability",
      "sourceUrl",
      "observedAt",
      "observedAtBasis",
      "fetchedAt"
    ],
    "additionalProperties": false,
    "properties": {
      "priceCents": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/PriceCents"
          },
          {
            "type": "null"
          }
        ]
      },
      "currency": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/Currency"
          },
          {
            "type": "null"
          }
        ]
      },
      "shipping": {
        "$ref": "#/components/schemas/Shipping"
      },
      "availability": {
        "$ref": "#/components/schemas/Availability"
      },
      "sourceUrl": {
        "$ref": "#/components/schemas/HttpsUrl"
      },
      "observedAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "observedAtBasis": {
        "$ref": "#/components/schemas/ObservationTimeBasis"
      },
      "fetchedAt": {
        "$ref": "#/components/schemas/UtcDateTime"
      }
    },
    "if": {
      "properties": {
        "priceCents": {
          "type": "null"
        }
      }
    },
    "then": {
      "properties": {
        "shipping": {
          "properties": {
            "status": {
              "const": "unknown"
            }
          }
        }
      }
    },
    "else": {
      "properties": {
        "currency": {
          "$ref": "#/components/schemas/Currency"
        }
      }
    }
  },
  "Offer": {
    "type": "object",
    "required": [
      "id",
      "productId",
      "seller",
      "source",
      "latest",
      "validUntil",
      "freshness",
      "eligible"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "productId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "seller": {
        "$ref": "#/components/schemas/Seller"
      },
      "source": {
        "$ref": "#/components/schemas/Source"
      },
      "latest": {
        "$ref": "#/components/schemas/Observation"
      },
      "validUntil": {
        "$ref": "#/components/schemas/UtcDateTime"
      },
      "freshness": {
        "type": "string",
        "enum": [
          "fresh",
          "expired"
        ]
      },
      "eligible": {
        "type": "boolean"
      }
    }
  },
  "Snapshot": {
    "type": "object",
    "required": [
      "id",
      "offerId",
      "seller",
      "source",
      "observation"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "$ref": "#/components/schemas/Uuid"
      },
      "offerId": {
        "$ref": "#/components/schemas/Uuid"
      },
      "seller": {
        "$ref": "#/components/schemas/Seller"
      },
      "source": {
        "$ref": "#/components/schemas/Source"
      },
      "observation": {
        "$ref": "#/components/schemas/Observation"
      }
    }
  },
  "SnapshotInput": {
    "type": "object",
    "required": [
      "observation",
      "reason"
    ],
    "additionalProperties": false,
    "properties": {
      "observation": {
        "$ref": "#/components/schemas/Observation"
      },
      "reason": {
        "type": "string",
        "minLength": 1,
        "maxLength": 240
      }
    }
  },
  "UserEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/User"
      }
    }
  },
  "SessionEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/Session"
      }
    }
  },
  "AlertEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/Alert"
      }
    }
  },
  "ReadNotificationEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/ReadNotification"
      }
    }
  },
  "ProductEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/Product"
      }
    }
  },
  "SnapshotEnvelope": {
    "type": "object",
    "required": [
      "data"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "$ref": "#/components/schemas/Snapshot"
      }
    }
  },
  "AlertList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Alert"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  },
  "NotificationList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Notification"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  },
  "CategoryList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Category"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  },
  "ProductList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Product"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  },
  "OfferList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Offer"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  },
  "SnapshotList": {
    "type": "object",
    "required": [
      "data",
      "meta"
    ],
    "additionalProperties": false,
    "properties": {
      "data": {
        "type": "array",
        "maxItems": 50,
        "items": {
          "$ref": "#/components/schemas/Snapshot"
        }
      },
      "meta": {
        "$ref": "#/components/schemas/Pagination"
      }
    }
  }
};

export const examples = {
  "User": {
    "value": {
      "data": {
        "id": "d0000000-0000-4000-8000-000000000001",
        "name": "Ana Silva",
        "email": "ana@example.com",
        "role": "consumer"
      }
    }
  },
  "Session": {
    "value": {
      "data": {
        "user": {
          "id": "d0000000-0000-4000-8000-000000000001",
          "name": "Ana Silva",
          "email": "ana@example.com",
          "role": "consumer"
        },
        "accessToken": "jwt-ficticio-para-exemplo",
        "refreshToken": "token-rotacionado-ficticio-para-exemplo",
        "tokenType": "Bearer",
        "expiresIn": 900,
        "refreshExpiresAt": "2027-01-04T12:00:00Z"
      }
    }
  },
  "Alert": {
    "value": {
      "data": {
        "id": "e0000000-0000-4000-8000-000000000001",
        "productId": "a0000000-0000-4000-8000-000000000001",
        "targetPriceCents": 199900,
        "currency": "BRL",
        "status": "active",
        "lastTriggeredAt": null,
        "createdAt": "2026-12-05T11:00:00Z",
        "updatedAt": "2026-12-05T11:00:00Z"
      }
    }
  },
  "PausedAlert": {
    "value": {
      "data": {
        "id": "e0000000-0000-4000-8000-000000000001",
        "productId": "a0000000-0000-4000-8000-000000000001",
        "targetPriceCents": 199900,
        "currency": "BRL",
        "status": "paused",
        "lastTriggeredAt": "2026-12-05T12:01:00Z",
        "createdAt": "2026-12-05T11:00:00Z",
        "updatedAt": "2026-12-05T12:05:00Z"
      }
    }
  },
  "AlertList": {
    "value": {
      "data": [
        {
          "id": "e0000000-0000-4000-8000-000000000001",
          "productId": "a0000000-0000-4000-8000-000000000001",
          "targetPriceCents": 199900,
          "currency": "BRL",
          "status": "paused",
          "lastTriggeredAt": "2026-12-05T12:01:00Z",
          "createdAt": "2026-12-05T11:00:00Z",
          "updatedAt": "2026-12-05T12:05:00Z"
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 1
      }
    }
  },
  "NotificationList": {
    "value": {
      "data": [
        {
          "id": "f0000000-0000-4000-8000-000000000001",
          "type": "price_target_reached",
          "alertId": "e0000000-0000-4000-8000-000000000001",
          "productId": "a0000000-0000-4000-8000-000000000001",
          "offerId": "b0000000-0000-4000-8000-000000000001",
          "priceCents": 189900,
          "targetPriceCents": 199900,
          "currency": "BRL",
          "observedAt": "2026-12-05T12:00:00Z",
          "createdAt": "2026-12-05T12:01:00Z",
          "readAt": null
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 1
      }
    }
  },
  "ReadNotification": {
    "value": {
      "data": {
        "id": "f0000000-0000-4000-8000-000000000001",
        "type": "price_target_reached",
        "alertId": "e0000000-0000-4000-8000-000000000001",
        "productId": "a0000000-0000-4000-8000-000000000001",
        "offerId": "b0000000-0000-4000-8000-000000000001",
        "priceCents": 189900,
        "targetPriceCents": 199900,
        "currency": "BRL",
        "observedAt": "2026-12-05T12:00:00Z",
        "createdAt": "2026-12-05T12:01:00Z",
        "readAt": "2026-12-05T12:15:00Z"
      }
    }
  },
  "CategoryList": {
    "value": {
      "data": [
        {
          "id": "c0000000-0000-4000-8000-000000000001",
          "name": "Celulares"
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 1
      }
    }
  },
  "Product": {
    "value": {
      "data": {
        "id": "a0000000-0000-4000-8000-000000000001",
        "name": "Telefone Exemplo 128 GB",
        "brand": "Marca Exemplo",
        "imageUrl": null,
        "categoryId": "c0000000-0000-4000-8000-000000000001",
        "variantAttributes": {
          "storage": "128 GB",
          "color": "azul",
          "condition": "novo"
        },
        "lowestEligiblePrice": {
          "offerId": "b0000000-0000-4000-8000-000000000001",
          "priceCents": 189900,
          "currency": "BRL",
          "observedAt": "2026-12-05T12:00:00Z",
          "validUntil": "2026-12-05T18:00:00Z"
        }
      }
    }
  },
  "ProductWithoutPrice": {
    "value": {
      "data": {
        "id": "a0000000-0000-4000-8000-000000000001",
        "name": "Telefone Exemplo 128 GB",
        "brand": "Marca Exemplo",
        "imageUrl": null,
        "categoryId": "c0000000-0000-4000-8000-000000000001",
        "variantAttributes": {
          "storage": "128 GB",
          "color": "azul",
          "condition": "novo"
        },
        "lowestEligiblePrice": null
      }
    }
  },
  "ProductList": {
    "value": {
      "data": [
        {
          "id": "a0000000-0000-4000-8000-000000000001",
          "name": "Telefone Exemplo 128 GB",
          "brand": "Marca Exemplo",
          "imageUrl": null,
          "categoryId": "c0000000-0000-4000-8000-000000000001",
          "variantAttributes": {
            "storage": "128 GB",
            "color": "azul",
            "condition": "novo"
          },
          "lowestEligiblePrice": {
            "offerId": "b0000000-0000-4000-8000-000000000001",
            "priceCents": 189900,
            "currency": "BRL",
            "observedAt": "2026-12-05T12:00:00Z",
            "validUntil": "2026-12-05T18:00:00Z"
          }
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 1
      }
    }
  },
  "OfferList": {
    "value": {
      "data": [
        {
          "id": "b0000000-0000-4000-8000-000000000001",
          "productId": "a0000000-0000-4000-8000-000000000001",
          "seller": {
            "id": "b0000000-0000-4000-8000-000000000009",
            "name": "Loja Exemplo"
          },
          "source": {
            "code": "example",
            "name": "Fonte fictícia"
          },
          "latest": {
            "priceCents": 189900,
            "currency": "BRL",
            "availability": "in_stock",
            "shipping": {
              "status": "unknown"
            },
            "sourceUrl": "https://example.com/ofertas/telefone-128-azul",
            "observedAt": "2026-12-05T12:00:00Z",
            "observedAtBasis": "provider",
            "fetchedAt": "2026-12-05T12:01:00Z"
          },
          "validUntil": "2026-12-05T18:00:00Z",
          "freshness": "fresh",
          "eligible": true
        },
        {
          "id": "b0000000-0000-4000-8000-000000000002",
          "productId": "a0000000-0000-4000-8000-000000000001",
          "seller": {
            "id": "b0000000-0000-4000-8000-000000000008",
            "name": "Outra Loja Exemplo"
          },
          "source": {
            "code": "example",
            "name": "Fonte fictícia"
          },
          "latest": {
            "priceCents": 179900,
            "currency": "BRL",
            "availability": "in_stock",
            "sourceUrl": "https://example.com/ofertas/telefone-128-azul-2",
            "observedAt": "2026-12-04T12:00:00Z",
            "fetchedAt": "2026-12-04T12:00:00Z",
            "observedAtBasis": "fetched",
            "shipping": {
              "status": "quoted",
              "amountCents": 1590,
              "totalCents": 181490,
              "deliveryScope": "Fortaleza - CE"
            }
          },
          "validUntil": "2026-12-04T18:00:00Z",
          "freshness": "expired",
          "eligible": false
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 2
      }
    }
  },
  "SnapshotInput": {
    "value": {
      "observation": {
        "priceCents": 189900,
        "currency": "BRL",
        "availability": "in_stock",
        "shipping": {
          "status": "unknown"
        },
        "sourceUrl": "https://example.com/ofertas/telefone-128-azul",
        "observedAt": "2026-12-05T12:00:00Z",
        "observedAtBasis": "provider",
        "fetchedAt": "2026-12-05T12:01:00Z"
      },
      "reason": "Restaurar observação documentada no atendimento EXEMPLO-01"
    }
  },
  "Snapshot": {
    "value": {
      "data": {
        "id": "a0000000-0000-4000-8000-000000000009",
        "offerId": "b0000000-0000-4000-8000-000000000001",
        "seller": {
          "id": "b0000000-0000-4000-8000-000000000009",
          "name": "Loja Exemplo"
        },
        "source": {
          "code": "example",
          "name": "Fonte fictícia"
        },
        "observation": {
          "priceCents": 189900,
          "currency": "BRL",
          "availability": "in_stock",
          "shipping": {
            "status": "unknown"
          },
          "sourceUrl": "https://example.com/ofertas/telefone-128-azul",
          "observedAt": "2026-12-05T12:00:00Z",
          "observedAtBasis": "provider",
          "fetchedAt": "2026-12-05T12:01:00Z"
        }
      }
    }
  },
  "SnapshotList": {
    "value": {
      "data": [
        {
          "id": "a0000000-0000-4000-8000-000000000009",
          "offerId": "b0000000-0000-4000-8000-000000000001",
          "seller": {
            "id": "b0000000-0000-4000-8000-000000000009",
            "name": "Loja Exemplo"
          },
          "source": {
            "code": "example",
            "name": "Fonte fictícia"
          },
          "observation": {
            "priceCents": 189900,
            "currency": "BRL",
            "availability": "in_stock",
            "shipping": {
              "status": "unknown"
            },
            "sourceUrl": "https://example.com/ofertas/telefone-128-azul",
            "observedAt": "2026-12-05T12:00:00Z",
            "observedAtBasis": "provider",
            "fetchedAt": "2026-12-05T12:01:00Z"
          }
        }
      ],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 1
      }
    }
  },
  "EmptyList": {
    "value": {
      "data": [],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 0
      }
    }
  }
};
