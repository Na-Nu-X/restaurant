import { Injectable, inject } from "@angular/core"
import { HttpClient } from "@angular/common/http"
import { Observable, catchError, map, of, shareReplay } from "rxjs"
import { apiUrl } from "../config/api"

export interface OpeningHourResponse {
    day_of_week:number, // 1 = Monday, …, 7 = Sunday
    open_time:string,
    close_time:string,
    is_closed_all_day:boolean
}

interface OpeningHoursResponse {
    success:boolean,
    message:string,
    today:number,
    opening_hours:OpeningHourResponse[]
}

export interface OpeningDay {
    day:number,
    name:string,
    hours:string|null,
    is_today:boolean
}

const DAY_NAMES:string[] = ["Pondelok", "Utorok", "Streda", "Štvrtok", "Piatok", "Sobota", "Nedeľa"] // Defines The Day Names

// Builds The Week
export function buildWeek(hours:OpeningHourResponse[], today:number):OpeningDay[] {
    return DAY_NAMES.map((name:string, index:number) => {
        const day:number = index + 1 // Gets The Day
        const entry:OpeningHourResponse|undefined = hours.find(hour => hour.day_of_week === day) // Gets The Entry

        return {
            day,
            name,
            hours: entry && !entry.is_closed_all_day ? `${entry.open_time} – ${entry.close_time}` : null,
            is_today: day === today
        }
    })
}

@Injectable({ providedIn: "root" })
export class OpeningHours {
    private http:HttpClient = inject(HttpClient) // Gets The HTTP Client

    // Gets The Weekly Schedule
    readonly week$:Observable<OpeningDay[]> = this.http.get<OpeningHoursResponse>(apiUrl("opening-hours/")).pipe(map((response:OpeningHoursResponse) => 
        response?.success && response.opening_hours.length > 0 ? buildWeek(response.opening_hours, response.today) : []),
            catchError(() => {
                return of<OpeningDay[]>([])
            }
        ),

        shareReplay({ 
            bufferSize: 1, 
            refCount: false 
        })
    )
}
