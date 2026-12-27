import { Component, input, model } from "@angular/core"

import type { InputSignal } from "@angular/core"
import type { Category, FilterGroup } from "../services/dish"
import type { ModelSignal } from "@angular/core"

const DEFAULT_ICON:string = "fa-solid fa-list" // Defines The Default Icon

@Component({
    selector: "app-filters",
    templateUrl: "./filters.html",
    styleUrl: "./filters.scss"
})
export class Filters {
    readonly groups:InputSignal<FilterGroup[]> = input<FilterGroup[]>([]) // Gets The Groups
    readonly selected:ModelSignal<number|null> = model<number|null>(null) // Gets The Selected Category ID

    // Method For Select The Category
    select(category_id:number|null):void {
        this.selected.set(this.selected() === category_id ? null : category_id) // Sets The Selected Category ID
    }

    // Method For Get The Custom Icon Of A Category
    icon(category:Category):string|null {
        return category.icon && category.icon !== DEFAULT_ICON ? category.icon : null
    }

    // Method For Get The Category Label
    label(category:Category):string {
        return category.name.charAt(0).toUpperCase() + category.name.slice(1)
    }
}
