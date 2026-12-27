import { Component, OnInit, computed, inject, signal } from "@angular/core"

import { Cart } from "../services/cart"
import { Dish } from "../services/dish"
import { Filters } from "../filters/filters"
import { SearchBar } from "../search-bar/search-bar"
import { DishCard } from "../dish-card/dish-card"
import { DishDetail, DishSelection } from "../dish-detail/dish-detail"
import { Toast } from "../shared/toast/toast.service"

import type { CartItem, ModifierItem } from "../services/cart"
import type { FilterGroup } from "../services/dish"
import type { Signal, WritableSignal } from "@angular/core"

type LoadState = "loading"|"ready"|"error"

// Function For Normalize The Text
function normalize(text:string):string {
    return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()
}

// Function For Get The Dish Count Label
export function dishCountLabel(count:number):string {
    if(count === 1) return "1 jedlo"
    if(count >= 2 && count <= 4) return `${count} jedlá`
    return `${count} jedál`
}

@Component({
    selector: "app-catalog",
    imports: [Filters, SearchBar, DishCard, DishDetail],
    templateUrl: "./catalog.html",
    styleUrl: "./catalog.scss",
})
export class Catalog implements OnInit {
    private dishService:Dish = inject(Dish) // Gets The Dish Service
    private cartService:Cart = inject(Cart) // Gets The Cart Service
    private toast:Toast = inject(Toast) // Gets The Toast
    private added_timer?:ReturnType<typeof setTimeout> // Gets The Added Timer

    readonly state:WritableSignal<LoadState> = signal<LoadState>("loading") // Gets The State
    readonly dishes:WritableSignal<CartItem[]> = signal<CartItem[]>([]) // Gets The Dishes
    readonly groups:WritableSignal<FilterGroup[]> = signal<FilterGroup[]>([]) // Gets The Groups

    readonly query:WritableSignal<string> = signal<string>("") // Gets The Query
    readonly category:WritableSignal<number|null> = signal<number|null>(null) // Gets The Category

    readonly selected_dish:WritableSignal<CartItem|null> = signal<CartItem|null>(null) // Gets The Selected Dish
    readonly just_added_id:WritableSignal<number|null> = signal<number|null>(null) // Gets The Just Added ID

    readonly skeletons:number[] = [1, 2, 3, 4, 5, 6] // Gets The Skeletons

    // Gets The Filtered Items
    readonly filtered:Signal<CartItem[]> = computed<CartItem[]>(() => {
        const query:string = normalize(this.query()) // Gets The Query
        const category:number|null = this.category() // Gets The Category

        return this.dishes().filter((one_dish:CartItem) =>
            (category === null || one_dish.category_id === category) &&
            (!query || normalize(`${one_dish.title} ${one_dish.description}`).includes(query))
        )
    })

    readonly has_active_filters:Signal<boolean> = computed<boolean>(() => this.query().trim() !== "" || this.category() !== null) // Checks If It Has Active Filters
    readonly result_label:Signal<string> = computed<string>(() => dishCountLabel(this.filtered().length)) // Gets The Result Label

    // Method Which Executes In Beginning
    ngOnInit():void {
        this.loadCategories()
        this.loadDishes()
    }

    // Method For Load The Categories
    private loadCategories():void {
        this.dishService.getCategories().subscribe({
            next:(response:{
                success:string,
                message:string,
                filter_groups:FilterGroup[]
            }) => {
                if(response?.success) this.groups.set(response.filter_groups) // Sets The Groups
                else console.error(response.message)
            },

            error:(error:any) => console.error(error)
        })
    }

    // Method For Load The Dishes
    loadDishes():void {
        this.state.set("loading") // Sets The State

        this.dishService.getDishes().subscribe({
            next:(response) => {
                if(response?.success) {
                    this.dishes.set(response.dishes) // Sets The Dishes
                    this.state.set("ready") // Sets The State
                }

                else {
                    console.error(response.message)
                    this.state.set("error") // Sets The State
                }
            },

            error:() => {
                this.state.set("error") // Sets The State
            }
        })
    }

    // Method For Reset The Filters
    resetFilters():void {
        this.query.set("") // Removes The Query
        this.category.set(null) // Removes The Category
    }

    // Method For Open The Dish Detail Panel
    open(dish:CartItem):void {
        this.selected_dish.set(dish) // Sets The Selected Dish
    }

    // Method For Close The Dish Detail Panel
    closeDetail():void {
        this.selected_dish.set(null) // Removes The Selected Dish
    }

    // Method For Quick Add
    quickAdd(dish:CartItem):void {
        if((dish.modifier_groups?.length ?? 0) > 0) {
            this.open(dish) // Opens The Dish Detail Panel
            return
        }

        this.addToCart(dish, [], 1) // Adds The Dish To Cart
    }

    // On Confirm Event
    onConfirm(selection:DishSelection):void {
        this.addToCart(selection.dish, selection.modifiers, selection.quantity) // Adds The Dish To Cart
        this.closeDetail() // Closes The Dish Detail Panel
    }

    // Method For Add To Cart With Visual Feedback
    private addToCart(dish:CartItem, modifiers:ModifierItem[], quantity:number):void {
        this.cartService.addToCart(dish, modifiers, quantity) // Adds The Dish To Cart

        clearTimeout(this.added_timer) // Clears The Added Timer
        this.just_added_id.set(dish.id) // Sets The Just Added ID
        this.added_timer = setTimeout(() => this.just_added_id.set(null), 1400) // Sets The Added Timer

        this.toast.success(`${quantity > 1 ? quantity + "× " : ""}${dish.title} je v košíku`, {
            label: "Zobraziť košík",
            run: () => this.cartService.openCart()
        })
    }
}
