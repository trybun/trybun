import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@trybun/ui/lib/utils';

// A paragraph by default; `render` gives another element (`render={<span />}`), as in Base UI.
const textVariants = cva('', {
  variants: {
    variant: {
      body: 'type-body',
      'body-strong': 'type-body-strong',
      'body-reading': 'type-body-reading',
      'body-reading-strong': 'type-body-reading-strong',
      caption: 'type-caption',
    },
  },
  defaultVariants: {
    variant: 'body',
  },
});

function Text({
  className,
  variant = 'body',
  render,
  ...props
}: useRender.ComponentProps<'p'> & VariantProps<typeof textVariants>) {
  return useRender({
    defaultTagName: 'p',
    props: mergeProps<'p'>({ className: cn(textVariants({ variant }), className) }, props),
    render,
    state: {
      slot: 'text',
      variant,
    },
  });
}

export { Text, textVariants };
