import { Component, computed, input, output } from "@angular/core"
import { DecimalPipe } from "@angular/common"
import { BRAND } from "../config/brand.config"
import { PricePipe } from "../shared/price.pipe"

import type { CartItem } from "../services/cart"
import type { InputSignal, OutputEmitterRef, Signal } from "@angular/core"

@Component({
    selector: "app-dish-card",
    imports: [PricePipe, DecimalPipe],
    templateUrl: "./dish-card.html",
    styleUrl: "./dish-card.scss",
})
export class DishCard {
    readonly dish:InputSignal<CartItem> = input.required<CartItem>()
    readonly just_added:InputSignal<boolean> = input<boolean>(false)

    readonly opened:OutputEmitterRef<CartItem> = output<CartItem>() // Gets The Opened Cart
    readonly quick_added:OutputEmitterRef<CartItem> = output<CartItem>() // Gets The Quick Added Cart

    readonly locale:string = BRAND.locale // Gets The Locale

    readonly has_options:Signal<boolean> = computed<boolean>(() => (this.dish().modifier_groups?.length ?? 0) > 0) // Checks If The Dish Has Options
    readonly has_rating:Signal<boolean> = computed<boolean>(() => (this.dish().rating_amount ?? 0) > 0) // Checks If The Dish Has Rating
    readonly allergen_numbers:Signal<string> = computed<string>(() => this.dish().allergens.map(allergen => allergen.number).join(", ")) // Gets The Allergen Numbers

    // Gets The Add Label
    readonly add_label:Signal<string> = computed<string>(() => this.has_options()
        ? `Vybrať možnosti: ${this.dish().title}`
        : `Pridať do košíka: ${this.dish().title}`)

    // On Add Event
    onAdd(event:Event):void {
        event.stopPropagation()
        this.quick_added.emit(this.dish()) // Sets The Quick Added Cart
    }
}
