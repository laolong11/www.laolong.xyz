import { mergeAttributes } from '@tiptap/core';
import Image from '@tiptap/extension-image';

const MIN_WIDTH = 120;
const DEFAULT_WIDTH = 480;

function getAlignMargins(align) {
  if (align === 'left') {
    return '10px auto 10px 0';
  }
  if (align === 'right') {
    return '10px 0 10px auto';
  }
  return '10px auto';
}

export default Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => {
          const width = element.getAttribute('data-width') || element.getAttribute('width');
          const parsed = Number(width);
          return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        },
        renderHTML: (attributes) => {
          if (!attributes.width) {
            return {};
          }
          return {
            'data-width': String(attributes.width),
            width: String(attributes.width)
          };
        }
      },
      align: {
        default: 'center',
        parseHTML: (element) => {
          const align = String(element.getAttribute('data-align') || '').trim().toLowerCase();
          if (['left', 'center', 'right'].includes(align)) {
            return align;
          }
          return 'center';
        },
        renderHTML: (attributes) => ({
          'data-align': ['left', 'center', 'right'].includes(attributes.align) ? attributes.align : 'center'
        })
      },
      localId: {
        default: null,
        parseHTML: (element) => String(element.getAttribute('data-local-id') || '').trim() || null,
        renderHTML: (attributes) => {
          if (!attributes.localId) {
            return {};
          }
          return {
            'data-local-id': String(attributes.localId)
          };
        }
      }
    };
  },
  renderHTML({ HTMLAttributes }) {
    const attrs = { ...HTMLAttributes };
    const rawAlign = String(attrs.align || attrs['data-align'] || '').trim().toLowerCase();
    const align = ['left', 'center', 'right'].includes(rawAlign) ? rawAlign : 'center';
    const styleParts = [];
    if (attrs.width) {
      styleParts.push(`width:${attrs.width}px`);
      styleParts.push('max-width:100%');
    }
    styleParts.push('height:auto');
    styleParts.push('display:block');
    styleParts.push(`margin:${getAlignMargins(align)}`);
    attrs.style = styleParts.join(';');
    return ['img', mergeAttributes(this.options.HTMLAttributes, attrs)];
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'editor-image-resize-wrap';
      wrapper.contentEditable = 'false';

      const image = document.createElement('img');
      image.className = 'editor-image-resize-target';
      image.draggable = false;

      const handle = document.createElement('span');
      handle.className = 'editor-image-resize-handle';
      handle.title = '拖动调整图片大小';

      let dragging = false;
      let startX = 0;
      let startWidth = 0;
      let moving = false;
      let moveStartX = 0;
      let moveDeltaX = 0;
      let moveArmed = false;
      let moveDirection = '';

      const updateLayout = (attrs) => {
        const align = ['left', 'center', 'right'].includes(attrs.align) ? attrs.align : 'center';
        wrapper.setAttribute('data-align', align);
        wrapper.style.margin = getAlignMargins(align);

        const currentWidth = Number(attrs.width);
        if (Number.isFinite(currentWidth) && currentWidth > 0) {
          wrapper.style.width = `${currentWidth}px`;
        } else {
          wrapper.style.width = `${DEFAULT_WIDTH}px`;
        }

        image.src = String(attrs.src || '');
        image.alt = String(attrs.alt || '');
        if (attrs.title) {
          image.title = String(attrs.title);
        } else {
          image.removeAttribute('title');
        }
      };

      const commitWidth = (width) => {
        const position = getPos();
        if (typeof position !== 'number') {
          return;
        }
        editor
          .chain()
          .focus()
          .setNodeSelection(position)
          .updateAttributes(this.name, { width: Math.round(width) })
          .run();
      };

      const commitAlign = (align) => {
        const position = getPos();
        if (typeof position !== 'number') {
          return;
        }
        editor
          .chain()
          .focus()
          .setNodeSelection(position)
          .updateAttributes(this.name, { align })
          .run();
      };

      const onMouseMove = (event) => {
        if (!dragging) {
          return;
        }
        const editorElement = editor.view.dom;
        const maxWidth = Math.max(MIN_WIDTH, Math.floor(editorElement.clientWidth - 30));
        const nextWidth = Math.min(maxWidth, Math.max(MIN_WIDTH, startWidth + (event.clientX - startX)));
        wrapper.style.width = `${nextWidth}px`;
      };

      const onMouseUp = () => {
        if (!dragging) {
          return;
        }
        dragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        commitWidth(parseFloat(wrapper.style.width || `${DEFAULT_WIDTH}`));
      };

      const onMoveMouseMove = (event) => {
        if (!moving) {
          return;
        }
        moveDeltaX = event.clientX - moveStartX;
        if (!moveArmed && Math.abs(moveDeltaX) < 4) {
          return;
        }
        moveArmed = true;
        if (moveDeltaX <= -32) {
          moveDirection = 'left';
          wrapper.setAttribute('data-drag-direction', 'left');
        } else if (moveDeltaX >= 32) {
          moveDirection = 'right';
          wrapper.setAttribute('data-drag-direction', 'right');
        } else {
          moveDirection = 'center';
          wrapper.setAttribute('data-drag-direction', 'center');
        }
      };

      const onMoveMouseUp = () => {
        if (!moving) {
          return;
        }
        moving = false;
        document.removeEventListener('mousemove', onMoveMouseMove);
        document.removeEventListener('mouseup', onMoveMouseUp);
        wrapper.removeAttribute('data-drag-direction');
        document.body.classList.remove('editor-image-moving');
        if (moveArmed) {
          if (moveDirection === 'left') {
            commitAlign('left');
          } else if (moveDirection === 'right') {
            commitAlign('right');
          } else {
            commitAlign('center');
          }
        }
        moveArmed = false;
        moveDirection = '';
      };

      handle.addEventListener('mousedown', (event) => {
        event.preventDefault();
        event.stopPropagation();
        dragging = true;
        startX = event.clientX;
        startWidth = wrapper.getBoundingClientRect().width;
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
      });

      wrapper.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const position = getPos();
        if (typeof position !== 'number') {
          return;
        }
        editor.chain().focus().setNodeSelection(position).run();
      });

      wrapper.addEventListener('mousedown', (event) => {
        if (event.target === handle || handle.contains(event.target)) {
          return;
        }
        if (event.button !== 0) {
          return;
        }
        moving = true;
        moveStartX = event.clientX;
        moveDeltaX = 0;
        moveArmed = false;
        moveDirection = '';
        document.body.classList.add('editor-image-moving');
        document.addEventListener('mousemove', onMoveMouseMove);
        document.addEventListener('mouseup', onMoveMouseUp);
      });

      wrapper.appendChild(image);
      wrapper.appendChild(handle);
      updateLayout(node.attrs);

      return {
        dom: wrapper,
        update: (updatedNode) => {
          if (updatedNode.type.name !== this.name) {
            return false;
          }
          updateLayout(updatedNode.attrs);
          return true;
        },
        stopEvent: (event) => {
          if (event.target === handle) {
            return true;
          }
          return handle.contains(event.target);
        },
        destroy: () => {
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseup', onMouseUp);
          document.removeEventListener('mousemove', onMoveMouseMove);
          document.removeEventListener('mouseup', onMoveMouseUp);
          wrapper.removeAttribute('data-drag-direction');
          document.body.classList.remove('editor-image-moving');
        }
      };
    };
  }
});
