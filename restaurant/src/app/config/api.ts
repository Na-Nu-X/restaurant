import { environment } from "../../environments/environment"

export const API_BASE_URL:string = environment.apiBaseUrl.replace(/\/+$/, "") // Gets The API Base URL

// Function For Build The API URL
export function apiUrl(path:string):string {
    return `${API_BASE_URL}/api/${path.replace(/^\/+/, "")}`
}
