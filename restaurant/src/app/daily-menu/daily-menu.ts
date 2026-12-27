import { Component, OnInit, inject, signal } from "@angular/core"
import { BRAND } from "../config/brand.config"
import { Dish } from "../services/dish"
import { PricePipe } from "../shared/price.pipe"
import { SECTIONS } from "../shared/section-scroll"

import type { Meal } from "../services/dish"
import type { WritableSignal } from "@angular/core"

export interface DailyMenuResponse {
    success:string,
    message:string,
    day_number:number,
    soup:string,
    meals:Meal[]
}

type LoadState = "loading" | "ready" | "error"

// Formats The Today's Date
function formatToday():string {
    // Gets The Text
    const text:string = new Intl.DateTimeFormat(
        BRAND.locale, 
        
        {
            weekday: "long", 
            day: "numeric", 
            month: "long" 
        }
    ).format(new Date())

    return text.charAt(0).toUpperCase() + text.slice(1)
}

@Component({
    selector: "app-daily-menu",
    imports: [PricePipe],
    templateUrl: "./daily-menu.html",
    styleUrl: "./daily-menu.scss",
})
export class DailyMenu implements OnInit {
    private dishService:Dish = inject(Dish) // Gets The Dish Service

    readonly section_id:"denne-menu" = SECTIONS.dailyMenu // Gets The Service ID
    readonly today:string = formatToday() // Gets The Today

    readonly state:WritableSignal<LoadState> = signal<LoadState>("loading") // Stores The Loading State Of The Daily Menu
    readonly soup:WritableSignal<string> = signal<string>("") // Stores The Daily Soup
    readonly meals:WritableSignal<Meal[]> = signal<Meal[]>([]) // Stores The Daily Meals

    // Method Which Executes In Beginning
    ngOnInit():void {
        this.dishService.getTodayMenu().subscribe({
            next:(response:DailyMenuResponse) => {
                if(response && response.success) {
                    this.soup.set(response.soup) // Sets The Daily Soup
                    this.meals.set([...response.meals].sort((a, b) => a.number - b.number)) // Sets The Daily Meals
                    this.state.set("ready") // Sets The Loading State Of The Daily Menu
                }

                else {
                    this.state.set("error") // Sets The Loading State Of The Daily Menu
                }
            },

            error:() => {
                this.state.set("error") // Sets The Loading State Of The Daily Menu
            }
        })
    }
}
