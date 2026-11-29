import type { ApiResponse } from "../types/index.js";

/** Огортає дані у стандартизовану відповідь ApiResponse<T>. */
export function createApiResponse<TData>(
  data: TData,
  meta?: Record<string, unknown>,
): ApiResponse<TData> {
  const response: ApiResponse<TData> = {
    success: true,
    data,
    timestamp: new Date(),
  };
  if (meta !== undefined) {
    response.meta = meta;
  }
  return response;
}
