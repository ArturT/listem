import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';

@Component({
  selector: 'le-highlight',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './highlight.component.html'
})
export class HighlightComponent implements OnChanges {
  @Input() public text: string;
  @Input() public phrase: string;

  // Matched fragments are always at odd indexes
  public fragments: string[] = [];

  public ngOnChanges() {
    const text = this.text || '';

    if (!this.phrase) {
      this.fragments = [text];
      return;
    }

    const escapedPhrase = this.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Splitting by a capturing group keeps the matches in the result
    this.fragments = text.split(new RegExp(`(${escapedPhrase})`, 'gi'));
  }
}
