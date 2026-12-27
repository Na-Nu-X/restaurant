import { Injectable, computed, signal } from "@angular/core"

import type { Signal, WritableSignal } from "@angular/core"

@Injectable({
    providedIn: "root",
})
export class Loading {
    private readonly pending:WritableSignal<number> = signal<number>(0) // Gets The Pending Requests Amount
    readonly is_loading:Signal<boolean> = computed<boolean>(() => this.pending() > 0) // Checks If At Least One Request Is Pending

    // Method For Register A Started Request
    show():void {
        this.pending.update((count:number) => count + 1) // Updates The Pending Requests Amount
    }

    // Method For Register A Finished Request
    hide():void {
        this.pending.update((count:number) => Math.max(0, count - 1)) // Updates The Pending Requests Amount
    }
}
