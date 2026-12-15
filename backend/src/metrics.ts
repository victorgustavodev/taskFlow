import type { NextFunction, Request, Response } from "express";
import {
  Counter,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from "prom-client";

const registry = new Registry();
collectDefaultMetrics({ register: registry });

const httpRequestsTotal = new Counter({
  name: "taskflow_http_requests_total",
  help: "Total de requisições HTTP recebidas pela API",
  labelNames: ["method", "route", "status_code"] as const,
  registers: [registry],
});

const httpRequestDurationSeconds = new Histogram({
  name: "taskflow_http_request_duration_seconds",
  help: "Duração das requisições HTTP em segundos",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

function resolveRouteLabel(request: Request): string {
  const routePath =
    typeof request.route?.path === "string" ? request.route.path : undefined;
  if (routePath) {
    return `${request.baseUrl || ""}${routePath}`;
  }
  return request.path;
}

export function metricsMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (request.path === "/metrics") {
    next();
    return;
  }

  const endTimer = httpRequestDurationSeconds.startTimer();

  response.on("finish", () => {
    const labels = {
      method: request.method,
      route: resolveRouteLabel(request),
      status_code: String(response.statusCode),
    };
    httpRequestsTotal.inc(labels);
    endTimer(labels);
  });

  next();
}

export async function renderMetrics(
  _request: Request,
  response: Response,
) {
  response.set("Content-Type", registry.contentType);
  response.end(await registry.metrics());
}
