---
---
# Ubuntu 环境与虚拟机配置

装 Ubuntu、配 VMware 虚拟机、换源、装软件和一次性环境踩坑都记在这里；日常高频命令、权限、进程、磁盘与网络排障见 [Linux 系统操作](./Linux系统操作.md)。

## 新机初始化顺序

| 步骤 | 做什么 | 看哪节 |
|---|---|---|
| 1 | 换国内镜像源，再 `sudo apt update` | [换源](#换源) |
| 2 | 禁用自动更新、按需调整时间 / 声卡 / 分辨率 | [Ubuntu 初始化与系统配置](#ubuntu-初始化与系统配置) |
| 3 | 装中文输入法，给 root 设密码 | 同上 |
| 4 | 虚拟机装 VMware Tools、配拖放复制粘贴、共享文件夹 | [VMware 虚拟机](#vmware-虚拟机) |
| 5 | 网络用 NAT 或桥接，确认能上网 | [网络配置](#网络配置) |
| 6 | 按需装 VSCode、GitHub Desktop 等 | [常用软件安装](#常用软件安装) |

## VMware 虚拟机

### 性能优化

[bilibili.com/video/BV1TN411X7Jb/?spm_id_from=333.1007.top_right_bar_window_custom_collection.content.click](https://www.bilibili.com/video/BV1TN411X7Jb/?spm_id_from=333.1007.top_right_bar_window_custom_collection.content.click)

- 删除不必要的硬件（虚拟机设置里不用的声卡、打印机、USB 控制器等直接移除）。
- 编辑 -> 首选项 -> 内存 -> 不交换虚拟机内存。
- 编辑 -> 首选项 -> 优先级 -> 高。
- 首选项 -> 设备 -> 关闭禁用自动运行。
- 虚拟机设置 -> 高级 -> 禁用侧通道（见下方[侧通道缓解](#侧通道缓解)）。
- 关闭自动更新、发送信息等等。

### VMware Tools 安装

手工安装 VMware Tools 方法：

```bash
sudo apt-get install open-vm-tools
sudo apt-get install open-vm-tools-desktop
sudo reboot
```

确保虚拟机设置中 -> 客户机隔离 -> 启用拖放和复制粘贴。一般会默认启用复制粘贴。

### 侧通道缓解

启动虚拟机时提示「已启用侧通道缓解。侧通道缓解可增强安全性，但也会降低性能」，这不是错误，只是性能警告：Hypervisor 默认开着针对 Meltdown、Spectre 一类 CPU 漏洞的缓解，在启用了虚拟化安全（VBS/Hyper-V）的 Windows 主机上开销更明显。

关掉的位置：虚拟机设置 →「选项」→「高级」→ 勾选「禁用侧通道缓解」，确定后重启虚拟机。

- 只在做实验、虚拟机里不跑不受信任的代码时关，关了就等于放弃这层防护。
- 这个开关只有 Workstation Pro 有，Player 没有。

### 磁盘扩容

VMware 的「扩展」不是原地加长：新增的容量要在虚拟机目录所在的分区里真实占出来，有些磁盘格式还会先复制一份，所以它先比较虚拟磁盘的「当前大小」和分区的「系统可用空间」。可用空间比当前大小还小，就报「文件系统的空间不足，无法执行选定的操作」，扩展直接失败。

处理办法是先把空间腾出来：把整个虚拟机文件夹移到剩余空间大于虚拟磁盘大小的分区（移动硬盘、U 盘都行），在那边完成扩展，再移回原处。扩展只能增大不能减小，一次别加太多；宿主机分区本身也不够时，只能清理或换盘。

在 VMware 里扩完只是虚拟磁盘变大了，客户机里还要把新增的未分配空间并进分区。Windows 客户机在「磁盘管理」里右键 C 盘「扩展卷」；Ubuntu 一般用 gparted，对根目录进行 resize 操作即可：

```bash
sudo apt install gparted
gparted
```

### 共享文件夹

```bash
vmware-hgfsclient  # 查看虚拟机设置共享文件夹是否开启
sudo mkdir -p /mnt/hgfs  # 创建挂载目录

# 挂载目录
sudo /usr/bin/vmhgfs-fuse .host:/ /mnt/hgfs -o allow_other -o uid=1000 -o gid=1000 -o umask=022

# 设置开机自动挂载
sudo vim /etc/fstab
# 在以上文件的最后加入以下这句
# .host:/ /mnt/hgfs fuse.vmhgfs-fuse allow_other,uid=1000,gid=1000,umask=022 0 0

sudo umount /mnt/hgfs   # 取消挂载
```

### Ubuntu 启动与启动错误

正常进系统时，GRUB 菜单路径：GRUB 菜单 -> Advanced options for Ubuntu -> 内核。

#### 磁盘扩容导致启动错误

一次实际踩坑：VmWareWorkstation 里 Ubuntu 20.04 虚拟机磁盘容量不够，想扩容然后发现宿主机磁盘也不够了。虚拟机在 D 盘，给 D 盘扩容后再打开虚拟机发现启动失败，具体表现是点击屏幕后会卡在一个近乎黑屏的界面。

有效的解决方法是：先给虚拟机扩容，利用 BIOS 修改开机方式然后开机，进入 Ubuntu 试用完成磁盘分盘，再把 BIOS 中的开机方式改回来，再开机就可以了。

原帖如下：

[虚拟机ubuntu20.04扩容时遇到的问题及解决方法（包含fdisk打不开、开机黑屏无法启动及一种扩容办法） - 知乎](https://zhuanlan.zhihu.com/p/615905268)

## 网络配置

### 虚拟机联网

主机需要开启网络共享？把虚拟网络整坏了就还原 VMware 的默认虚拟网络设置。

#### NAT 模式

**NAT 网络是 VMware 默认模式。**

虚拟机在内部网络中使用私有 IP 地址，并通过主机的 NAT 功能将数据包转换为公共 IP 地址，虚拟机的私有 IP 地址对外不可见。

以下是在 VMware 中配置 Ubuntu 系统使用 NAT 模式的步骤：

1. 关闭 Ubuntu 虚拟机，确保其完全关机。
2. 打开 VMware，点击"编辑"菜单，选择"虚拟网络编辑器"。
3. 选择"VMnet8"网络，点击"更改设置"。
4. 点击"还原默认设置"，确保网络配置正确。
5. 在虚拟机设置中，选择网络适配器，选择"NAT 模式"，并确保"启动时连接"被勾选。
6. 启动 Ubuntu 虚拟机。
7. 打开系统设置中的网络连接，选择自动（DHCP）获取 IP 地址。
8. 打开终端，使用 `ping www.google.com` 或 `ping www.baidu.com` 测试网络连接。

#### 桥接模式

虚拟机和外部网络可以相互直接访问。由于虚拟机具有与主机相同网段的 IP 地址，外部网络可以像访问其他物理计算机一样访问虚拟机，虚拟机也可以主动访问外部网络。

> 垃圾校园网！搞得我用不了桥接，改成手机热点就行了！

VMware 这边只要两步：

1. 关闭虚拟机后打开「虚拟机 → 设置 → 网络适配器」，勾选「已启用网络连接」，连接方式选「桥接模式」。「复制物理网络连接状态」不用勾。
2. 「编辑 → 虚拟网络编辑器」，点右下角「更改设置」（需要管理员权限），选中 `VMnet0`，把「桥接到」设为「自动」。不必指定具体物理网卡。

客户机里配地址有两种方式。图形界面：右上角网络图标 →「编辑连接」，选中有线连接 →「编辑」→「IPv4 设置」，方式选「手动」，填 IP、掩码、网关和 DNS。IP 要和主机同网段且没被占用，网关、DNS 跟主机一致；保存后把连接关掉再打开即可生效，用 `ifconfig` 或「连接信息」核对。

netplan 方式（Ubuntu 17.10 之后的默认网络配置）：

```shell
sudo vim /etc/netplan/01-network-manager-all.yaml
```

DHCP 自动获取 IP：

```yaml
network:
  version: 2
  renderer: NetworkManager
  ethernets:
    ens33:
      dhcp4: true     # 开启 IPv4 的 DHCP 自动获取
      dhcp6: false    # 关闭 IPv6 的 DHCP（嵌入式开发无需 IPv6，可选）
      optional: true  # 网卡启动时无需等待 IP 获取完成，避免开机卡顿
```

```bash
# 应用 netplan 配置
sudo netplan apply
# 重启 NetworkManager 确保生效（可选）
sudo systemctl restart NetworkManager
# 再次查看 IP，确认是否获取到
ip a show ens33
```

#### 突然连不上网

1. 在虚拟机中执行：

```shell
# 查询网络服务
systemctl status network
# 重启网络服务
systemctl start network
```

2. 在主机任务管理器中找到服务 -> 启动 / 重启 VMware NAT Service。

### 内网穿透

[Cpolar快速入门教程：Ubuntu系列 - cpolar 极点云官网](https://www.cpolar.com/blog/cpolar-quick-start-tutorial-ubuntu-series)

**FRP（Fast Reverse Proxy）** 是一款高性能的开源**反向代理应用**，核心用途是**内网穿透**：把位于防火墙或 NAT（网络地址转换）之后、没有公网 IP 的内网服务，安全地暴露到公网上。

#### 核心组件与工作原理

FRP 采用客户端-服务端（C/S）架构：

- **frps（服务端）**：部署在拥有**公网 IP** 的服务器上，作为中转站接收外部的访问请求。
- **frpc（客户端）**：部署在内网机器上（个人电脑、公司服务器、NAS 等），主动与 frps 建立一条持久连接。

外部用户访问公网服务器（frps）的某个端口时，frps 按预设规则把请求通过已建立的连接转发给内网 frpc，frpc 再交给本地对应的服务（Web 服务器、SSH 等）。外部用户就仿佛直接访问到了内网服务。

#### 主要功能与特性

- **多协议支持**：支持 TCP、UDP、HTTP、HTTPS 等常见协议。
- **多种代理类型**：**STCP/SUDP** 用于安全暴露内网服务，无需在服务端开放端口；**XTCP** 支持 P2P 点对点连接，流量不经过服务器中转，能充分利用带宽。
- **连接复用**：支持 TCP 连接流式复用，一条连接承载多个请求，降低延迟。
- **安全与扩展**：支持 Token 身份验证、TLS 加密传输，提供客户端/服务端插件系统和 Web UI 管理面板。

#### 典型应用场景

- 外网通过 SSH 访问公司或家中的电脑、管理内网的数据库或 OA 系统。
- 将本地开发环境临时暴露到公网，方便团队或客户预览测试。
- 将家庭 NAS、个人博客、私有云盘发布到公网。
- 远程访问和监控内网的传感器、摄像头等物联网设备。

## Ubuntu 初始化与系统配置

### Root 用户

Ubuntu 默认 root 是禁用的，**要先重新设置密码才能使用**。

```shell
sudo passwd root
```

### 中文输入

安装中文语言包，但是不要更改文件夹名字为中文！

```shell
sudo apt-get install ibus-pinyin
```

执行后重启。在设置里找到 Keyboard -> Input Source -> Chinese -> Chinese(pinyin)，选择成功后重启。

### 时间同步

在设置界面选择中国上海时区。如果时间仍不正确，则：

1. 安装 ntpdate 工具：

```bash
sudo apt-get install ntpdate
```

2. 同步系统时间与网络时间：

```bash
sudo ntpdate cn.pool.ntp.org
```

新系统也可以先用 `timedatectl` 看当前时区和自动同步状态（`timedatectl set-ntp true` 开启 NTP 同步）。

### 声卡

有时启动时电脑麦克风初始化顺序有误，可以重新加载声卡：

```bash
systemctl --user restart pipewire pipewire-pulse wireplumber  # 若使用 PipeWire
```

### 分辨率调整

1. **打开设置**：点击屏幕左上角的 Ubuntu 图标，选择"设置"；或者点击屏幕右上角的系统菜单图标，选择"Settings"。
2. **选择显示设置**：在设置窗口中，点击"设备"选项，然后选择"显示器"；或者直接找到并点击"Displays"选项卡。
3. **调整分辨率**：在右侧的显示器设置窗口中，你会看到可用的分辨率列表。点击想要的分辨率，然后点击"应用"。系统会提示确认更改，点击"保持更改"即可。

### 禁用自动更新

```bash
systemctl stop unattended-upgrades.service
systemctl disable unattended-upgrades.service
```

### Ubuntu 系统升级

22.04 → 24.04 是跨 LTS 的大版本升级，升级前先备份重要数据、确认磁盘空间够，并把现有的 22.04 更新到最新。

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install update-manager-core
sudo do-release-upgrade            # 24.04.1 发布后才会放行；开发期加 -d 提前跨版本
```

- 升级过程会多次询问是否保留旧配置，拿不准就回车选默认。
- Package Configuration 界面，按 Tab 键才能选中 OK。
- 升级完成后 `lsb_release -a` 确认版本，再 `sudo apt autoremove` 清掉旧内核。

**不要轻易升级系统……很容易失败，尤其是升级过程不要乱操作。**

## 换源

下载一些大文件尽量找镜像网站。

### 常用镜像网站

```text
清华大学 https://mirrors.tuna.tsinghua.edu.cn/
华为云   https://mirrors.huaweicloud.com/
```

各镜像的换源说明和同步状态在帮助页上，以清华为参考：[ubuntu | 镜像站使用帮助 | 清华大学开源软件镜像站](https://mirrors.tuna.tsinghua.edu.cn/help/ubuntu/)

### Ubuntu 24.04 换源

24.04 起默认源文件是 deb822 格式的 `/etc/apt/sources.list.d/ubuntu.sources`，不再是 `/etc/apt/sources.list`。先备份再整段替换：

```bash
sudo cp /etc/apt/sources.list.d/ubuntu.sources /etc/apt/sources.list.d/ubuntu.sources.bak  # 备份
sudo vim /etc/apt/sources.list.d/ubuntu.sources
```

清华源的内容（其余镜像只改 `URIs`）：

```text
Types: deb
URIs: https://mirrors.tuna.tsinghua.edu.cn/ubuntu/
Suites: noble noble-updates noble-security
Components: main restricted universe multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
```

- `Suites` 必须写 `noble`（24.04 的代号），写成 `jammy` 会把源指回 22.04。
- arm64、树莓派等非 x86 机器要把 `ubuntu/` 换成 `ubuntu-ports/`。
- 中科大 `mirrors.ustc.edu.cn`、阿里 `mirrors.aliyun.com`、网易 `mirrors.163.com` 路径相同，改 `URIs` 即可。
- 改完 `sudo apt update`；报签名错误多半是 `Signed-By` 路径不对或镜像还没同步完。

## 常用软件安装

### 安装 .deb 包

```bash
sudo dpkg -i example.deb
sudo apt --fix-broken install  # 尝试安装缺失的依赖包，或移除冲突的软件包
```

### wget / curl

一般已经安装。`curl` 和 `wget` 的常用区别见 [Linux 系统操作的易混命令对比](./Linux系统操作.md#易混命令对比)。

### VSCode

在 Windows 中使用 VS Code Remote，连接虚拟机即可；Vim 也可以集成到 VS Code 中。

```bash
sudo apt update
sudo apt install wget gpg apt-transport-https

wget -qO- https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor > packages.microsoft.gpg
sudo install -D -o root -g root -m 644 packages.microsoft.gpg /etc/apt/keyrings/packages.microsoft.gpg

echo "deb [arch=amd64,arm64,armhf signed-by=/etc/apt/keyrings/packages.microsoft.gpg] https://packages.microsoft.com/repos/code stable main" | sudo tee /etc/apt/sources.list.d/vscode.list > /dev/null

sudo apt update

sudo apt install code
# 卸载
sudo apt remove code
```

### GitHub Desktop

```shell
sudo apt update && sudo apt upgrade
wget https://github.com/shiftkey/desktop/releases/download/release-3.4.13-linux1/GitHubDesktop-linux-amd64-3.4.13-linux1.deb
sudo dpkg -i GitHubDesktop-linux-amd64-3.4.13-linux1.deb
```

### 卸载 PostgreSQL

1. 打开 SSH 命令行终端。
2. 运行以下命令，以从 Ubuntu 中删除 PostgreSQL：`sudo apt-get --purge remove postgresql`。
3. 删除相关的安装：`sudo apt-get --purge remove postgresql*`。
4. 删除配置及相关文件：`sudo rm -r /etc/postgresql/`。
5. 删除用户和所在组：`sudo userdel -r postgres`。

## 桌面与其他

### 创建桌面快捷方式

本质上创建的是符号链接；相对路径怎么解析、目标删了会怎样，见 [Linux 系统操作的软链接与硬链接](./Linux系统操作.md#软链接与硬链接)。

[『ubuntu使用」在桌面建立一个文件夹的快捷方式 - 奥卡修罗 - 博客园](https://www.cnblogs.com/aocshallo1/p/18718667)

```bash
ln -s /home/hanphone/ros2_ws /home/hanphone/桌面/ros2_ws
```

注意权限。

### 字体安装

把 `.ttf` / `.otf` 字体文件放到用户字体目录（只对当前用户生效）或系统字体目录（所有用户生效），再刷新字体缓存：

```bash
# 当前用户
mkdir -p ~/.local/share/fonts
cp 字体文件.ttf ~/.local/share/fonts/

# 或系统级
sudo mkdir -p /usr/share/fonts/truetype/custom
sudo cp 字体文件.ttf /usr/share/fonts/truetype/custom/

# 刷新缓存并确认已识别
fc-cache -fv
fc-list | grep -i "字体名"
```
