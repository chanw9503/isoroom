import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@client/shared/lib/cn"

// 기준: docs/adr/0023-quiet-screens-one-3d-room.md, 디자인 시스템 Button 미리보기.
// 누르는 것은 모두 44px 이상. 못 누름은 흐림 대신 옅은 면 + 이유 글자.
// 테두리 색은 variant가 정한다 (기본 class에 border-transparent를 두면 cn 없이 쓸 때 색이 묻힌다).
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 border bg-clip-padding font-semibold whitespace-nowrap select-none transition-transform duration-(--duration-press) ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface disabled:text-ink-muted disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // 주: 한 화면에 하나
        default: "border-transparent bg-ink text-on-ink hover:bg-ink/90",
        // 보조: 옅은 면, 테두리 없음
        secondary: "border-transparent bg-surface text-ink hover:bg-rule",
        // 알약·테두리: 여러 개를 나란히 둘 때
        outline: "border-control-border bg-card text-ink hover:bg-surface",
        // 글자만
        ghost: "border-transparent text-ink-sub hover:bg-surface hover:text-ink",
        // 위험: 채우지 않고 오류 색 테두리와 글자
        destructive: "border-danger bg-card text-danger hover:bg-danger/5",
        link: "border-transparent text-ink-sub underline underline-offset-4 hover:text-ink disabled:bg-transparent",
      },
      size: {
        // 보통 버튼 48px
        default: "h-control rounded-lg px-5 text-body",
        // 화면 아래 주 버튼 56px, 폭 전체
        cta: "h-cta w-full rounded-lg px-5 text-button",
        // 줄 안의 작은 버튼 (복사, 입금 확인) 44px
        sm: "h-touch-min rounded-md px-3.5 text-small",
        // 빠른 시간 선택 알약 44px
        pill: "h-touch-min rounded-full px-4.5 text-sub font-medium",
        icon: "size-touch-min rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
