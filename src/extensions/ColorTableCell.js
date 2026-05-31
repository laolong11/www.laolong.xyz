import { TableCell } from '@tiptap/extension-table';

export default TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => {
          if (!attributes.backgroundColor) {
            return {};
          }
          return {
            style: `background-color:${attributes.backgroundColor};`
          };
        }
      }
    };
  }
});
