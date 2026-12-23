import { Component, Inject, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { MdDialogRef, MD_DIALOG_DATA } from '@angular/material';

import { ListDetailsService } from '../list-details/list-details.service';

@Component({
  selector: 'le-edit-list-item-dialog',
  styleUrls: [ './edit-list-item-dialog.component.scss' ],
  templateUrl: './edit-list-item-dialog.component.html'
})
export class EditListItemDialogComponent implements OnInit {
  public editListItemForm: FormGroup;
  public currentListItemName = this.data.itemName;
  public currentListItemDescription = this.data.itemDescription;

  constructor(
    private mdDialogRef: MdDialogRef<EditListItemDialogComponent>,
    @Inject(MD_DIALOG_DATA) private data: {
      listId: string,
      itemId: string,
      itemName: string,
      itemDescription: string,
      itemExists: (name: string) => boolean
    },
    private listDetailsService: ListDetailsService
  ) { }

  public ngOnInit() {
    this.configureForm();
  }

  public editListItem() {
    const name = this.editListItemForm.value.name;

    // An unchanged name is always fine, so that the description of an item
    // that already has a duplicate on the list can still be edited.
    if (name !== this.currentListItemName && this.data.itemExists(name)) {
      this.editListItemForm.get('name').setErrors({ itemExists: true });
      return;
    }

    this.listDetailsService.editListItem(
      this.data.listId,
      this.data.itemId,
      name,
      this.editListItemForm.value.description
    );
    this.mdDialogRef.close();
  }

  private configureForm() {
    this.editListItemForm = new FormGroup({
      name: new FormControl(this.data.itemName, Validators.required),
      description: new FormControl(this.data.itemDescription)
    });
  }
}
