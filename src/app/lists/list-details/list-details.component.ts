import {
  Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MdCheckboxChange, MdDialog } from '@angular/material';
import { Subscription } from 'rxjs/Subscription';

import { AddListItemDialogComponent } from '../add-list-item-dialog/add-list-item-dialog.component';
import {
  EditListItemDialogComponent
} from '../edit-list-item-dialog/edit-list-item-dialog.component';
import {
  DeleteListItemDialogComponent
} from '../delete-list-item-dialog/delete-list-item-dialog.component';
import { ListDetailsService } from './list-details.service';

// How long the rows stay in place after the last check or uncheck
const MOVE_DELAY = 1500;
// How long taps on the rows are ignored after the rows have moved
const TAP_BLOCK_DURATION = 300;
// Space above the item after a jump, it covers the fixed toolbar and the shadow below it
const JUMP_OFFSET = 94;

@Component({
  selector: 'le-list-details',
  styleUrls: [ './list-details.component.scss' ],
  templateUrl: './list-details.component.html'
})
export class ListDetailsComponent implements OnInit, OnDestroy {
  @ViewChild('searchInput') public searchInput: ElementRef;

  public listId = this.route.snapshot.params['id'];
  public list = this.listDetailsService.getList(this.listId);
  public loadingListItems = true;
  public listItems = [];
  // The displayed rows. They can be older than listItems while the rows are held in place.
  public uncheckedItems = [];
  public checkedItems = [];
  // Keys of the displayed rows with the tinted background
  public tintedItems: { [itemId: string]: boolean } = {};
  // The first displayed row of each letter
  public letterIndex: Array<{ letter: string, itemId: string }> = [];
  // The letter under the finger
  public activeLetter: string = null;
  // The middle of the active letter, inside the letter index
  public previewTop = 0;
  // The side of the screen touched by the finger
  public previewSide: 'left' | 'right' = 'right';
  public letterPanelOpen = false;
  public tapsBlocked = false;
  public searchPhrase = '';
  public searchFocused = false;
  public canAddSearchedItem = false;

  private listItemsSubscription: Subscription;
  private moveTimer = null;
  private tapBlockTimer = null;

  constructor(
    private listDetailsService: ListDetailsService,
    private route: ActivatedRoute,
    private elementRef: ElementRef,
    private mdDialog: MdDialog
  ) { }

  public ngOnInit() {
    this.listItemsSubscription = this.listDetailsService.getListItems(this.listId)
      .subscribe((listItems) => {
        this.listItems = listItems;
        this.loadingListItems = false;

        // Otherwise the rows are updated when the timer ends
        if (this.moveTimer === null) {
          this.filterListItems();
        }
      });
  }

  public ngOnDestroy() {
    this.listItemsSubscription.unsubscribe();
    clearTimeout(this.moveTimer);
    clearTimeout(this.tapBlockTimer);
  }

  public searchItems(phrase: string) {
    this.searchPhrase = phrase.trim();
    this.cancelMoveTimer();
    this.filterListItems();
  }

  public openSearch() {
    // The search field is at the top of the page, below the fixed toolbar
    window.scrollTo(0, 0);
    // Must run directly in the click handler, otherwise iOS does not open the keyboard
    this.searchInput.nativeElement.focus();
  }

  public focusSearch(searchInput: HTMLInputElement) {
    this.searchFocused = true;
    this.clearSearch(searchInput);
  }

  public clearSearch(searchInput: HTMLInputElement) {
    searchInput.value = '';
    this.searchItems('');
  }

  public closeSearch(searchInput: HTMLInputElement) {
    this.clearSearch(searchInput);
    // Hides the on-screen keyboard
    searchInput.blur();
  }

  public addSearchedItem(searchInput: HTMLInputElement) {
    // Hides the on-screen keyboard. The phrase stays, so that the results show the new item.
    searchInput.blur();

    if (this.canAddSearchedItem) {
      this.canAddSearchedItem = false;
      this.cancelMoveTimer();
      this.listDetailsService.addListItem(this.listId, this.searchPhrase, null);
    }
  }

  public scrollToItem(itemId: string) {
    const row = this.elementRef.nativeElement.querySelector(`[data-item-id="${itemId}"]`);

    if (row) {
      window.scrollTo(0, window.pageYOffset + row.getBoundingClientRect().top - JUMP_OFFSET);
    }
  }

  public pickLetter(itemId: string) {
    this.closeLetterPanel();
    this.scrollToItem(itemId);
  }

  @HostListener('document:keydown.escape')
  public closeLetterPanel() {
    this.letterPanelOpen = false;
  }

  // Jumps to the letter under the finger, also while the finger slides over the letters
  public slideLetters(event: TouchEvent, letterNav: HTMLElement, side: 'left' | 'right') {
    // Prevents the page from scrolling with the finger and the click after a tap
    event.preventDefault();

    const { top, height } = letterNav.getBoundingClientRect();
    const lastPosition = this.letterIndex.length - 1;
    const letterHeight = height / (lastPosition + 1);
    const touchedPosition = Math.floor((event.touches[0].clientY - top) / letterHeight);
    // The finger can slide above the first letter or below the last one
    const position = Math.max(0, Math.min(touchedPosition, lastPosition));
    const entry = this.letterIndex[position];

    if (entry && entry.letter !== this.activeLetter) {
      this.activeLetter = entry.letter;
      this.previewSide = side;
      this.previewTop = letterNav.offsetTop + (position + .5) * letterHeight;
      this.scrollToItem(entry.itemId);
    }
  }

  public openAddListItemDialog() {
    this.mdDialog.open(AddListItemDialogComponent, {
      data: {
        listId: this.listId,
        itemExists: (name: string) => this.itemExists(name)
      }
    });
  }

  public openEditListItemDialog(itemId: string, itemName: string, itemDescription: string) {
    this.mdDialog.open(EditListItemDialogComponent, {
      data: {
        listId: this.listId,
        itemId,
        itemName,
        itemDescription,
        itemExists: (name: string) => this.itemExists(name, itemId)
      }
    });
  }

  public openDeleteListItemDialog(itemId: string, itemName: string) {
    this.mdDialog.open(DeleteListItemDialogComponent, {
      data: {
        listId: this.listId,
        itemId,
        itemName
      }
    });
  }

  public toggleItem(event: MdCheckboxChange, item) {
    // Keeps the displayed row in sync, it stays in place until the timer ends
    item.checked = event.checked;

    // Started before saving, because Firebase emits the changed list right away
    this.cancelMoveTimer();
    this.moveTimer = setTimeout(() => this.moveItems(), MOVE_DELAY);

    this.listDetailsService.toggleItem(this.listId, item.$key, event.checked);
  }

  private cancelMoveTimer() {
    clearTimeout(this.moveTimer);
    this.moveTimer = null;
  }

  private moveItems() {
    const previousOrder = this.displayedOrder();

    this.moveTimer = null;
    this.filterListItems();

    if (this.displayedOrder() !== previousOrder) {
      this.blockTaps();
    }
  }

  // Prevents a tap aimed at the previous position of a row from hitting another item
  private blockTaps() {
    this.tapsBlocked = true;
    clearTimeout(this.tapBlockTimer);
    this.tapBlockTimer = setTimeout(() => this.tapsBlocked = false, TAP_BLOCK_DURATION);
  }

  private displayedOrder() {
    return this.uncheckedItems.concat(this.checkedItems).map((item) => item.$key).join();
  }

  private itemExists(name: string, ignoredItemId?: string) {
    const normalizedName = this.normalizeName(name);

    return this.listItems.some((item) => {
      return item.$key !== ignoredItemId && this.normalizeName(item.name) === normalizedName;
    });
  }

  private normalizeName(name: string) {
    return (name || '').trim().toLowerCase();
  }

  // Firebase sorts uppercase letters before lowercase ones, which would split the letter groups.
  // Plain comparison instead of localeCompare, because it never mixes different first letters.
  private compareItems(itemA, itemB) {
    const nameA = this.normalizeName(itemA.name);
    const nameB = this.normalizeName(itemB.name);

    if (nameA === nameB) {
      // Keeps the order of equal names stable
      return itemA.$key < itemB.$key ? -1 : 1;
    }

    return nameA < nameB ? -1 : 1;
  }

  // Switches the background each time the first letter changes
  private tintItems() {
    let tinted = false;
    let previousLetter = null;

    this.tintedItems = {};
    this.uncheckedItems.concat(this.checkedItems).forEach((item) => {
      const letter = this.normalizeName(item.name).charAt(0);

      if (previousLetter !== null && letter !== previousLetter) {
        tinted = !tinted;
      }

      this.tintedItems[item.$key] = tinted;
      previousLetter = letter;
    });
  }

  private indexLetters() {
    const itemIds: { [letter: string]: string } = {};

    // Unchecked rows are first, so a letter leads to a checked one only if there is no other
    this.uncheckedItems.concat(this.checkedItems).forEach((item) => {
      const letter = this.indexLetter(item.name);
      itemIds[letter] = itemIds[letter] || item.$key;
    });

    // The # sign sorts before the letters, like the digits do on the list
    this.letterIndex = Object.keys(itemIds).sort()
      .map((letter) => ({ letter, itemId: itemIds[letter] }));
  }

  // Names that do not start with a letter share the # sign
  private indexLetter(name: string) {
    const lowerCase = this.normalizeName(name).charAt(0);
    const upperCase = lowerCase.toUpperCase();

    return lowerCase === upperCase ? '#' : upperCase;
  }

  private filterListItems() {
    const phrase = this.searchPhrase.toLowerCase();

    const filteredItems = this.listItems.filter((item) => {
      return (item.name || '').toLowerCase().indexOf(phrase) !== -1;
    }).sort((itemA, itemB) => this.compareItems(itemA, itemB));

    this.uncheckedItems = filteredItems.filter((item) => !item.checked);
    this.checkedItems = filteredItems.filter((item) => item.checked);
    this.tintItems();
    this.indexLetters();
    this.canAddSearchedItem = phrase !== '' && !this.itemExists(phrase);
  }
}
