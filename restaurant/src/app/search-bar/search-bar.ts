import { Component, ElementRef, input, model, viewChild } from "@angular/core"

import type { ModelSignal, InputSignal, Signal } from "@angular/core"

@Component({
    selector: "app-search-bar",
    templateUrl: "./search-bar.html",
    styleUrl: "./search-bar.scss"
})
export class SearchBar {
    readonly value:ModelSignal<string> = model<string>("") // Stores The Current Search Text
    readonly placeholder:InputSignal<string> = input<string>("Hľadať...") // Sets The Placeholder
    readonly label:InputSignal<string> = input<string>("Vyhľadávanie") // Sets The Label

    private readonly field:Signal<ElementRef<HTMLInputElement>> = viewChild.required<ElementRef<HTMLInputElement>>("field") // Gets The Field

    // Method For Delete The Search And Keep Typing
    clear():void {
        this.value.set("") // Sets The Search Text
        this.field().nativeElement.focus() // Focuses The Field
    }
}
