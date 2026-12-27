import {
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core"

import { DecimalPipe } from "@angular/common"
import { BRAND } from "../config/brand.config"
import { PricePipe } from "../shared/price.pipe"

import type { CartItem, ModifierGroup, ModifierItem } from "../services/cart"
import type { InputSignal, OutputEmitterRef, Signal, WritableSignal } from "@angular/core"

export interface DishSelection {
    dish:CartItem,
    modifiers:ModifierItem[],
    quantity:number
}

const MAX_QUANTITY:number = 20 // Defines The Maximum Quantity

@Component({
    selector: "app-dish-detail",
    imports: [PricePipe, DecimalPipe],
    templateUrl: "./dish-detail.html",
    styleUrl: "./dish-detail.scss"
})
export class DishDetail {
    private document:Document = inject(DOCUMENT) // Gets The Document
    private dialog:Signal<ElementRef<HTMLDialogElement>> = viewChild.required<ElementRef<HTMLDialogElement>>("dialog") // Gets The Dialog

    readonly dish:InputSignal<CartItem|null> = input<CartItem|null>(null) // Stores The Dish

    readonly closed:OutputEmitterRef<void> = output<void>() // Gets The Closed State
    readonly confirmed:OutputEmitterRef<DishSelection> = output<DishSelection>() // Gets The Confirmed State

    readonly locale:string = BRAND.locale // Gets The Locale
    readonly max_quantity:number = MAX_QUANTITY // Gets The Maximum Quantity

    readonly selections:WritableSignal<Record<number, number[]>> = signal<Record<number, number[]>>({}) // Gets The Selections
    readonly quantity:WritableSignal<number> = signal<number>(1) // Gets The Quantity
    readonly show_errors:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If There Are Any Errors To Show

    readonly groups:Signal<ModifierGroup[]> = computed<ModifierGroup[]>(() => this.dish()?.modifier_groups ?? []) // Gets The Groups

    // Gets The Selected Items
    readonly selected_items:Signal<ModifierItem[]> = computed<ModifierItem[]>(() => {
        const selections:Record<number, number[]> = this.selections() // Gets The Selections
        return this.groups().flatMap((one_group:ModifierGroup) => one_group.items.filter((one_item:ModifierItem) => selections[one_group.id]?.includes(one_item.id)))
    })

    readonly unit_price:Signal<number> = computed<number>(() => (this.dish()?.price ?? 0) + this.selected_items().reduce((sum:number, item:ModifierItem) => sum + item.extra_price, 0)) // Gets The Unit Price
    readonly total_price:Signal<number> = computed<number>(() => this.unit_price() * this.quantity()) // Gets The Total Price

    // Gets The Missing Groups
    readonly missing_groups:Signal<ModifierGroup[]> = computed<ModifierGroup[]>(() => {
        const selections:Record<number, number[]> = this.selections() // Gets The Selections
        return this.groups().filter(group => group.is_required && !(selections[group.id]?.length))
    })

    constructor() {
        effect(() => {
            const dish:CartItem|null = this.dish() // Gets The Dish
            const dialog:HTMLDialogElement = this.dialog().nativeElement // Gets The Dialog

            untracked(() => {
                if(dish) {
                    this.selections.set({}) // Sets The Selections
                    this.quantity.set(1) // Sets The Quantity
                    this.show_errors.set(false) // Sets The Information That There Aren't Any Errors To Show

                    if(!dialog.open) dialog.showModal() // Shows The Dialog
                }

                else if(dialog.open) {
                    dialog.close() // Closes The Dialog
                }

                this.document.documentElement.classList.toggle("is-scroll-locked", !!dish)
            })
        })

        inject(DestroyRef).onDestroy(() => this.document.documentElement.classList.remove("is-scroll-locked"))
    }

    // Method For Check If An Option Is Selected
    isSelected(group:ModifierGroup, item:ModifierItem):boolean {
        return this.selections()[group.id]?.includes(item.id) ?? false
    }

    // Method For Toggle The Option
    toggle(group:ModifierGroup, item:ModifierItem):void {
        this.selections.update((selections:Record<number, number[]>) => {
            const current:number[] = selections[group.id] ?? [] // Gets The Current Selection
            let next:number[] // Stores The Next Selection

            if(group.is_multiple_choice) {
                next = current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id] // Sets The Next Selection
            }

            else {
                next = current.includes(item.id) && !group.is_required ? [] : [item.id] // Sets The Next Selection
            }

            return { 
                ...selections, 
                [group.id]: next 
            }
        })
    }

    // Method For Check If A Group Should Show Its "Required" Error
    isMissing(group:ModifierGroup):boolean {
        return this.show_errors() && this.missing_groups().some((missing:ModifierGroup) => missing.id === group.id)
    }

    // Method For Change The Quantity
    changeQuantity(delta:number):void {
        this.quantity.update((quantity:number) => Math.min(MAX_QUANTITY, Math.max(1, quantity + delta))) // Updates The Quantity
    }

    // Method For Add The Dish With The Chosen Options To The Cart
    confirm():void {
        const dish:CartItem|null = this.dish() // Gets The Dish
        if(!dish) return

        const missing:ModifierGroup[] = this.missing_groups() // Gets The Missing Groups

        if(missing.length > 0) {
            this.show_errors.set(true) // Sets The Information That There Are Any Errors To Show
            this.document.getElementById(this.groupId(missing[0]))?.scrollIntoView({ behavior: "smooth", block: "center" }) // Scrolls To The First Group That Still Needs A Choice
            return
        }

        this.confirmed.emit({ 
            dish, 
            modifiers: this.selected_items(), 
            quantity: this.quantity() 
        })
    }

    // Method For Close The Dialog
    close():void {
        this.closed.emit() // Sets The Closed State
    }

    // On Dialog Click Event
    onDialogClick(event:MouseEvent):void {
        if(event.target === this.dialog().nativeElement) this.close() // Closes The Dialog
    }

    // On Cancel Event
    onCancel(event:Event):void {
        event.preventDefault() // Prevents The Default Behaviour
        this.close() // Closes The Dialog
    }

    // Method For Get The Group ID
    groupId(group:ModifierGroup):string {
        return `modifier-group-${group.id}`
    }

    // Method For Get The Group Hint
    groupHint(group:ModifierGroup):string {
        const rule:string = group.is_multiple_choice ? "vyberte ľubovoľne" : "vyberte 1" // Gets The Rule
        return group.is_required ? `Povinné · ${rule}` : `Voliteľné · ${rule}`
    }
}
