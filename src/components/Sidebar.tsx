import { Layout, Menu } from 'antd';
import type { MenuProps, SiderProps } from 'antd';
import type { ReactNode } from 'react';

export interface SidebarProps extends Omit<SiderProps, 'children'> {
  logo?: ReactNode;
  footer?: ReactNode;
  menu: MenuProps;
}

export function Sidebar({ logo, footer, menu, collapsed = false, collapsible = true, ...props }: SidebarProps) {
  return (
    <Layout.Sider
      {...props}
      collapsed={collapsed}
      collapsible={collapsible}
      className={`dg-sidebar${props.className ? ` ${props.className}` : ''}`}
    >
      {logo ? <div className="dg-sidebar__logo">{logo}</div> : null}
      <Menu {...menu} mode={menu.mode ?? 'inline'} inlineCollapsed={collapsed} />
      {footer ? <div className="dg-sidebar__footer">{footer}</div> : null}
    </Layout.Sider>
  );
}
