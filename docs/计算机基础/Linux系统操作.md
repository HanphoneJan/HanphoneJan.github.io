---
---
# Linux 系统操作 - 寒枫

## 系统基础

### 虚拟机设置

#### VMware 优化
[bilibili.com/video/BV1TN411X7Jb/?spm_id_from=333.1007.top_right_bar_window_custom_collection.content.click](https://www.bilibili.com/video/BV1TN411X7Jb/?spm_id_from=333.1007.top_right_bar_window_custom_collection.content.click)

删除不必要的硬件
- 编辑 -> 首选项 -> 内存 -> 不交换虚拟机内存
- 编辑 -> 首选项 -> 优先级 高
- 首选项 -> 设备 -> 关闭禁用自动运行
- 虚拟机设置 -> 高级 -> 禁用侧通道
- 关闭自动更新、发送信息等等

#### VMware Tools 安装
手工安装 VMware tools 方法：

```bash
sudo apt-get install open-vm-tools
sudo apt-get install open-vm-tools-desktop
sudo reboot
```

确保虚拟机设置中 --> 客户机隔离 --> 启用拖放和复制粘贴

一般会默认启用复制粘贴

#### 侧通道缓解
启动虚拟机时提示「已启用侧通道缓解。侧通道缓解可增强安全性，但也会降低性能」，这不是错误，只是性能警告：Hypervisor 默认开着针对 Meltdown、Spectre 一类 CPU 漏洞的缓解，在启用了虚拟化安全（VBS/Hyper-V）的 Windows 主机上开销更明显。

关掉的位置：虚拟机设置 →「选项」→「高级」→ 勾选「禁用侧通道缓解」，确定后重启虚拟机。

- 只在做实验、虚拟机里不跑不受信任的代码时关，关了就等于放弃这层防护。
- 这个开关只有 Workstation Pro 有，Player 没有。

### 系统配置

#### 声卡
有时启动时电脑麦克风初始化顺序有误，可以重新加载声卡

```bash
systemctl --user restart pipewire pipewire-pulse wireplumber  # 若使用PipeWire
```

#### 分辨率调整
1. **打开设置**： 点击屏幕左上角的 Ubuntu 图标，选择"设置"。 或者，点击屏幕右上角的系统菜单图标，选择"Settings"。

2. **选择显示设置**： 在设置窗口中，点击"设备"选项，然后选择"显示器"。 或者，在设置窗口中，直接找到并点击"Displays"选项卡。

3. **调整分辨率**： 在右侧的显示器设置窗口中，您会看到可用的分辨率列表。 点击您想要的分辨率，然后点击"应用"。系统会提示您确认更改，点击"保持更改"即可

#### 时间同步
在设置界面选择中国上海时区。如果时间不正确，则

1. 安装 ntpdate工具：
   ```bash
   sudo apt-get install ntpdate
   ```

2. 同步系统时间与网络时间
   ```bash
   sudo ntpdate cn.pool.ntp.org
   ```

#### 中文输入
安装中文语言包，但是不要更改文件夹名字为中文！

```shell
sudo apt-get install ibus-pinyin
```

执行后重启

Keyboard -> Input Source -> Chinese -> Chinese(pinyin)

选择成功后重启

#### Root 用户
Ubuntu 默认 root 是禁用的，**要先重新设置密码才能使用**。

```shell
sudo passwd root
```

#### 一切皆文件
只要某个资源支持 "打开、读取、写入、关闭" 这组核心操作，操作系统就会将其封装成 "文件"，并分配一个唯一的 "文件描述符（File Descriptor, FD）" 来管理。

### 系统更新

#### 禁用自动更新
```bash
systemctl stop unattended-upgrades.service
systemctl disable unattended-upgrades.service
```

#### Ubuntu 系统升级
22.04 → 24.04 是跨 LTS 的大版本升级，升级前先备份重要数据、确认磁盘空间够，并把现有的 22.04 更新到最新。

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install update-manager-core
sudo do-release-upgrade            # 24.04.1 发布后才会放行；开发期加 -d 提前跨版本
```

- 升级过程会多次询问是否保留旧配置，拿不准就回车选默认。
- Package Configuration 界面，按 Tab 键才能选中 OK。
- 升级完成后 `lsb_release -a` 确认版本，再 `sudo apt autoremove` 清掉旧内核。

**不要轻易升级系统……很容易失败，尤其是升级过程不要乱操作**

### 磁盘管理

#### 磁盘扩容
VMware 的「扩展」不是原地加长：新增的容量要在虚拟机目录所在的分区里真实占出来，有些磁盘格式还会先复制一份，所以它先比较虚拟磁盘的「当前大小」和分区的「系统可用空间」。可用空间比当前大小还小，就报「文件系统的空间不足，无法执行选定的操作」，扩展直接失败。

处理办法是先把空间腾出来：把整个虚拟机文件夹移到剩余空间大于虚拟磁盘大小的分区（移动硬盘、U 盘都行），在那边完成扩展，再移回原处。扩展只能增大不能减小，一次别加太多；宿主机分区本身也不够时，只能清理或换盘。

在 VMware 里扩完只是虚拟磁盘变大了，客户机里还要把新增的未分配空间并进分区。Windows 客户机在「磁盘管理」里右键 C 盘「扩展卷」；Ubuntu 一般用 gparted，对根目录进行 resize 操作即可：

```bash
sudo apt install gparted
gparted
```

#### 共享文件夹
```bash
vmware-hgfsclient  # 查看虚拟机设置共享文件夹是否开启
sudo mkdir /mnt/hgfs  # 创建挂载目录

# 挂载目录
sudo /usr/bin/vmhgfs-fuse .host:/ /mnt/hgfs -o allow_other -o uid=1000 -o gid=1000 -o umask=022

# 设置开机自动挂载
sudo gedit /etc/fstab
# 在以上文件的最后加入以下这句
.host:/ /mnt/hgfs fuse.vmhgfs-fuse allow_other,uid=1000,gid=1000,umask=022 0 0

sudo umount /mnt/hgfs   # 取消挂载
```

#### Ubuntu 启动
GRUB 菜单 -> Advanced options for Ubuntu -> 内核

##### 磁盘扩容导致启动错误
VmWareWorkstation，Ubuntu20.04 虚拟机磁盘容量不够了，想扩容然后发现宿主机磁盘也不够了。虚拟机在 D 盘，给 D 盘扩容后再打开虚拟机发现启动失败。具体是这样的：

点击屏幕后会卡在一个近乎黑屏的界面。

还好找到了一个有效的帖子，解决方法是先给虚拟机扩容，利用 BIOS 修改开机方式然后开机，进入 Ubuntu 试用完成磁盘分盘，再把 BIOS 中的开机方式改回来，再开机就可以了。

原帖如下：
[虚拟机ubuntu20.04扩容时遇到的问题及解决方法（包含fdisk打不开、开机黑屏无法启动及一种扩容办法） - 知乎](https://zhuanlan.zhihu.com/p/615905268)

## 网络配置

### 联网设置

#### 虚拟机联网
主机需要开启网络共享？
整坏网络了就还原 VMware 的默认虚拟网络设置

##### 配置 NAT 模式
**NAT 网络是 VMware 默认模式**

虚拟机在内部网络中使用私有 IP 地址，并通过主机的 NAT 功能将数据包转换为公共 IP 地址，虚拟机的私有 IP 地址对外不可见。

以下是在 VMware 中配置 Ubuntu 系统使用 NAT 模式的步骤：

1. 关闭 Ubuntu 虚拟机，确保其完全关机
2. 打开 VMware，点击"编辑"菜单，选择"虚拟网络编辑器"
3. 选择"VMnet8"网络，点击"更改设置"
4. 点击"还原默认设置"，确保网络配置正确
5. 在虚拟机设置中，选择网络适配器，选择"NAT 模式"，并确保"启动时连接"被勾选
6. 启动 Ubuntu 虚拟机
7. 打开系统设置中的网络连接，选择自动（DHCP）获取 IP 地址
8. 打开终端，使用 `ping www.google.com` 或 `ping www.baidu.com` 测试网络连接

##### 配置桥接模式
虚拟机和外部网络可以相互直接访问。由于虚拟机具有与主机相同网段的 IP 地址，外部网络可以像访问其他物理计算机一样访问虚拟机，虚拟机也可以主动访问外部网络。

**垃圾校园网！搞得我用不了桥接，改成手机热点就行了！**

VMware 这边只要两步：

1. 关闭虚拟机后打开「虚拟机 → 设置 → 网络适配器」，勾选「已启用网络连接」，连接方式选「桥接模式」。「复制物理网络连接状态」不用勾。
2. 「编辑 → 虚拟网络编辑器」，点右下角「更改设置」（需要管理员权限），选中 `VMnet0`，把「桥接到」设为「自动」。不必指定具体物理网卡。

客户机里配地址有两种方式。图形界面：右上角网络图标 →「编辑连接」，选中有线连接 →「编辑」→「IPv4 设置」，方式选「手动」，填 IP、掩码、网关和 DNS。IP 要和主机同网段且没被占用，网关、DNS 跟主机一致；保存后把连接关掉再打开即可生效，用 `ifconfig` 或「连接信息」核对。

netplan 方式（Ubuntu 17.10 之后的默认网络配置）：

```shell
sudo vim /etc/netplan/01-network-manager-all.yaml
```

DHCP 自动获取 IP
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
# 应用netplan配置
sudo netplan apply
# 重启NetworkManager确保生效（可选）
sudo systemctl restart NetworkManager
# 再次查看IP，确认是否获取到
ip a show ens33
```

##### 突然连不上网
1. 在虚拟机中执行
```shell
# 查询网络服务
systemctl status network
# 重启网络服务
systemctl start network
```
2. 在主机任务管理器中找到服务 -> 启动/重启 VMware NAT Service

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

## 常用命令

### 命令行基础

#### 快捷键
```
ctrl + c    中断当前进程
ctrl + alt + t  启动终端
tab键       可以自动补全
ctrl + h    显示隐藏文件
```

#### 基本命令
```bash
ls                  # 查询当前目录下文件，绿色为可执行
ls -a               # 会显示.开头的隐藏文件
pwd                 # 查询当前路径
cd ..               # 返回
cd                  # 进入某个文件夹或文件
touch               # create a file
touch file          # 创建文件
mkdir               # 创建文件夹，但是只能逐级创建
mkdir -p            # 递归创建
rm                  # 删除文件
rm -r               # 删除文件夹
clear               # 清屏
sudo reboot         # 重启

# 文件操作
cat                 # 显示文件内容、合并文件以及创建简单文件
vim file            # 编辑文件
echo                # 把文本内容输出到标准输出
grep                # 过滤

# 软件管理
sudo apt install    # 安装软件
sudo dpkg -i        # 安装.db文件
dpkg

# 配置文件
vim ~/.bashrc
source

# 环境变量
printenv            # 打印所有环境变量
~/                  # 代表主目录

# 搜索
sudo find /usr -type d -name "*gz*" 2>/dev/null  搜索

# 系统更新
sudo apt update && sudo apt upgrade
```

### 文件操作类

| 命令      | 用途          | 示例                                   |
| ------- | ----------- | ------------------------------------ |
| `ls`    | 列出目录内容      | `ls -l /home`                        |
| `cd`    | 切换目录        | `cd /var/log`                        |
| `pwd`   | 显示当前路径      | `pwd`                                |
| `mkdir` | 创建目录        | `mkdir newdir`                       |
| `rm`    | 删除文件或目录     | `rm file.txt`，`rm -rf dir/`          |
| `cp`    | 复制文件或目录     | `cp a.txt b.txt`，`cp -r dir1/ dir2/` |
| `mv`    | 移动或重命名文件    | `mv old.txt new.txt`                 |
| `touch` | 创建空文件或修改时间戳 | `touch file.txt`                     |

#### 压缩和解压
`-xzvf` 是 `tar` 命令的**选项组合**，每个字母都代表一个具体操作。

- **`-x`**：**eXtract**（提取/解压）。告诉 `tar` 我要解包，而不是打包（打包用 `-c`）。
- **`-z`**：**Zip**（通过 gzip 解压）。告诉 `tar` 这个文件是 `.gz` 格式的（即 `gzip` 压缩），需要先解压缩再解包。如果是 `.bz2` 格式，这里要换成 `-j`。
- **`-v`**：**Verbose**（详细输出）。
- **`-f`**：**File**（指定文件）。

```bash
tar -xvf test.rar
tar -xzvf test.rar
```

### 软链接与硬链接

一个文件名并不是文件本身，它只是目录里的一条记录：名字 → inode 号。inode（index node，索引节点）保存权限、属主、大小、时间戳和数据块位置，唯独不保存名字。硬链接和软链接改的正是这条记录的不同部分，所以它们在「能不能跨文件系统」「目标删了会怎样」上的表现完全相反。

#### 硬链接

```bash
ln report.txt report.bak        # 建一个硬链接
ls -li report.txt report.bak    # 第一列是 inode，第三列是链接计数
```

两条目录项指向同一个 inode，inode 里的链接计数（link count）加一。两个名字完全平等，没有「原件」和「副本」之分：从任意一个名字编辑，另一个立刻看到；`chmod`、`chown` 改的也是同一份元数据。这也是 `ls -l` 看不出区别的原因 —— 硬链接在目录里长得和普通文件一模一样。

限制有两条，都在文件系统层面：

- **不能跨文件系统**：inode 号只在单个文件系统内唯一，`ln /data/a.txt /home/b.txt` 会报 `Invalid cross-device link`。跨盘只能复制。
- **不能给目录建**：内核直接拒绝（`Operation not permitted`）。允许的话目录树会出现环，`fsck` 和 `find` 都判断不出哪里是尽头。目录下的 `.` 和 `..` 是内核自己维护的硬链接，普通用户建不了。

删除只是把计数减一：

```bash
rm report.txt        # 计数 2 -> 1，数据还在
rm report.bak        # 计数归零，且没有进程打开它，数据块才真正释放
```

反过来也成立：文件被 `rm` 之后如果还有进程握着它的 fd，空间不会释放 —— 这就是「`df` 满了但 `du` 加起来对不上」的经典原因，排查办法见「故障排查」里的磁盘那一节。

#### 软链接

```bash
ln -s /var/log/nginx/access.log current.log   # 建软链接
ls -l current.log                             # 首字符是 l，末尾 -> 目标
```

软链接（symbolic link，也叫 symlink）是独立的一个 inode，类型为 `l`，内容就是目标路径那串字节。它不是「指向 inode」，而是「指向另一个路径」，因此可以跨文件系统，也可以指向目录；代价是多一次路径解析，以及目标一旦改名或删除，链接就断了。

目标被删掉之后链接本身仍然存在，这种叫悬空链接（dangling link）：

```bash
ls -l broken.log        # 通常显示为红色或闪烁，取决于 LS_COLORS 和终端
test -e broken.log      # 假：顺着链接读不到目标
test -L broken.log      # 真：链接本身还在
readlink broken.log     # 仍然打印它保存的那串路径
```

脚本里判断「链接能不能用」要用 `-e`（顺着链接去 stat 目标），判断「这个路径是不是链接」才用 `-L`。**别靠 `ls` 的颜色**：颜色来自 `LS_COLORS` 的环境配置，换一台机器、换一个终端、或者把输出重定向到文件，红色就没了。

几个常用命令：

```bash
readlink current.log        # 打印链接里存的路径，不做解析
readlink -f current.log     # 逐级解析到最终的真实路径
readlink -e current.log     # 同上，但要求每一段都存在；悬空链接返回非零
find . -type l              # 找出当前目录下所有软链接
find . -xtype l             # 只找悬空的那几个
```

`find . -xtype l` 是个省事的写法：`-xtype` 对软链接判断的是解引用之后的类型，目标不存在时它匹配 `l`，正好筛出悬空链接。

**相对路径是最常见的坑。** `ln -s` 不会把你写的路径转成绝对路径，它原样存进去；解析时相对的是链接所在目录，不是你执行命令时的当前目录：

```bash
cd /opt/app
ln -s ../config/app.yml conf.yml    # 存进去的就是 ../config/app.yml
# 链接在 /opt/app 下，../config/app.yml 从 /opt/app 出发 -> /opt/config/app.yml
mv conf.yml /etc/app/               # 链接本身没变，目标却变成 /etc/config/app.yml
```

也就是说，同一段相对目标，链接放在哪个目录，解析结果就跟着变。跨目录建链接时用绝对路径最稳，或者让 shell 先算好：

```bash
ln -s "$(realpath ../config/app.yml)" conf.yml
```

另外两个容易踩的点：

- **目标已经是目录时，链接会建到目录里面**：`ln -s /data backup` 在 `backup` 是目录时得到 `backup/data`，不是覆盖 `backup`。要覆盖同名链接用 `-f`，但 `-f` 只删文件，遇到真目录照样往里建。
- **`chmod` 会顺着链接改到目标**：Linux 上 `chmod` 对软链接是解引用的，改链接本身的权限没有意义，访问权限由目标决定。

#### 对比

| 维度 | 硬链接 | 软链接 |
|---|---|---|
| inode | 与源文件共用同一个 | 独立，内容是目标路径 |
| `ls -l` 首字符 | `-`，看起来就是普通文件 | `l` |
| 链接计数 | 每个名字各加一 | 不影响目标的计数 |
| 跨文件系统 | 不行 | 可以 |
| 指向目录 | 不行 | 可以 |
| 目标删除后 | 数据仍在，另一个名字照常读写 | 变成悬空链接，访问报错 |
| 源文件改名/移动 | 不受影响，仍指向同一个 inode | 断开，存的是旧路径 |
| 典型用途 | 同一份数据多个入口、增量备份（`rsync --link-dest`）、省空间 | 版本切换、把配置或数据目录指到别处、`/usr/bin` 下的命令 |

拷贝和备份时注意：`cp -a` 与 `rsync -a` 都会保留权限、属主和时间戳，软链接默认都原样复制（加 `-L` 才展开成目标内容），但硬链接只有 `cp -a` 会保留，`rsync` 要额外加 `-H`。

### 文件内容查看

| 命令              | 用途           | 示例                                       |
| --------------- | ------------ | ---------------------------------------- |
| `cat`           | 查看文件内容       | `cat file.txt`                           |
| `less` / `more` | 分页查看文件内容     | `less file.txt`                          |
| `head`          | 查看前 N 行      | `head -n 10 file.txt`                    |
| `tail`          | 查看后 N 行或实时追踪 | `tail -n 20 file.txt`，`tail -f file.txt` |
| `wc`            | 统计行数/字数/字符数  | `wc -l file.txt`                         |
| `grep`          | 文本搜索         | `grep "error" file.log`                  |
| `find`          | 文件查找         | `find /etc -name "*.conf"`               |
| `file`          | 查看文件类型       | `file image.jpg`                         |

### 权限与用户管理

| 命令 | 用途 | 示例 |
|---|---|---|
| `chmod` | 修改文件权限 | `chmod 755 script.sh` |
| `chown` | 更改文件所有者 | `chown user:group file.txt` |
| `umask` | 设置默认权限掩码 | `umask 022` |
| `whoami` | 显示当前用户名 | `whoami` |
| `id` | 显示当前用户ID信息 | `id` |
| `sudo` | 以超级用户权限执行命令 | `sudo apt update` |
| `passwd` | 修改用户密码 | `passwd` |
| `adduser` / `useradd` | 添加用户 | `adduser newuser` |
| `usermod` / `deluser` | 修改/删除用户 | `usermod -aG sudo user`，`deluser user` |

#### 权限位与 755

Linux 权限分三组：所有者（owner）、所属组（group）、其他人（others）。每组的数字由 `读=4、写=2、执行=1` 相加得到：

```text
7 = 4+2+1 = rwx
5 = 4+0+1 = r-x
4 = 4+0+0 = r--
```

所以 `755 = rwxr-xr-x`，三组依次是所有者 `rwx`、所属组 `r-x`、其他人 `r-x`。

常见取值：

- `755`：所有者可读/写/执行，组和其他人可读/可执行但不能改。
- `644`：所有者可读/写，组和其他人只读，普通文本、配置、图片等文件用这个。
- `600`：只有所有者可读/写，私钥、密码配置等敏感文件用这个。
- `777`：任何人都可读/写/执行，安全风险大，不建议使用。

为什么目录和可执行文件常用 `755`：

- 目录的 `r` 是能列出内容，`x` 是能进入和访问目录里的文件，`w` 是能在目录里创建/删除/重命名文件。目录设成 `644` 会因缺少 `x` 进不去；设成 `777` 则任何人都能删改里面的文件。`755` 让所有者能管理、其他人能进入读取但不能乱改。
- 脚本和程序需要 `x` 才能执行，`755` 让所有者可修改、其他人可执行但不能改。普通数据文件不需要执行位，给 `755` 反而多给了执行权限。

Linux 新建文件/目录的默认权限由 `umask` 决定，例如 `umask 022`：

```text
目录基准 777 - 022 = 755
文件基准 666 - 022 = 644
```

这也是目录里到处见到 `755` 的一个原因。按最小权限原则授权，不要对普通文件、上传目录一刀切 `chmod -R 755` 或 `chmod 777`。

修改权限与所有者、所属组的命令：

```bash
chmod 755 script.sh
chmod 644 config.txt
chgrp dev file
chown alice:dev file
chown :dev file
```

#### 文件所属组

**所属组（group owner / group）** 是文件或目录关联的一个用户组，与所有者一起决定权限归属。它不是文件内容的一部分，而是权限属性。

文件的所属组和用户所属的组不是一回事：

- 文件所属组：这个文件属于哪个组，如 `dev`、`www-data`。
- 用户所属组：一个用户属于哪些组，如主组 `bob`、附加组 `dev`、`docker`。

如果一个用户属于文件所属组但不是所有者，就按组权限位获得权限。权限判断顺序是匹配即止、不是叠加：

1. 进程用户 ID 等于文件所有者 → 用所有者权限；
2. 否则进程的组 ID 或附加组包含文件所属组 → 用所属组权限；
3. 否则 → 用其他人权限。

查看文件所属组：

```bash
ls -l file
stat file
stat -c '%U %G %a %n' file
```

查看用户所属组：

```bash
groups bob
id bob
id -g   # 主组 GID
id -G   # 所有组 GID
```

新建文件的默认所属组：

- 一般是创建文件进程的**有效组 ID（EGID）**，通常就是创建者的主组（`/etc/passwd` 第 4 个字段）。
- 如果父目录设置了 **setgid 位（SGID）**，新建文件/目录的所属组继承父目录的所属组，而不是创建者主组。共享目录常用这种做法：

```bash
sudo mkdir /srv/shared
sudo chgrp dev /srv/shared
sudo chmod 2775 /srv/shared   # 2 开头是 setgid，ls -ld 显示 drwxrwsr-x
```

对目录设 setgid 后，新建的子目录通常也继承 setgid 位；对普通文件设 setgid 的含义不同，主要影响执行时的有效组，不用于控制新文件组。

修改所属组：

```bash
chgrp dev file
chown :dev file
chown alice:dev file          # 同时改所有者和组
chgrp -R dev /srv/shared
```

权限限制：root 可以改成任意组；普通用户通常只能修改自己拥有的文件，并且只能改到自己所属的组。`newgrp dev` 可临时切换当前 shell 的有效组，之后新建文件的默认组变为 `dev`，但共享目录更常用 SGID 管理。

#### ls -l 输出解析

```text
-rwxr-xr-x 1 alice dev ...
│└──┬──┘ │  │     │
│   │    │  │     └─ 所属组：dev
│   │    │  └─────── 所有者：alice
│   │    └────────── 硬链接计数：1
│   └─────────────── 权限位：rwxr-xr-x（755）
└─────────────────── 文件类型：- 表示普通文件
```

- 第一个字符是文件类型：`-` 普通文件、`d` 目录、`l` 符号链接、`c` 字符设备、`b` 块设备、`s` 套接字、`p` 管道。
- 权限位三组三位分别是所有者、所属组、其他人。
- `1` 是硬链接计数，普通文件新建时通常为 1；对目录这个数与子目录数量有关。
- `alice` 是所有者、`dev` 是所属组；`...` 省略的是大小、修改时间和文件名。
- 判断权限时：`alice` 按所有者权限 `rwx`；`dev` 组中其他用户按组权限 `r-x`；其他人按 `r-x`。即使 `alice` 也在 `dev` 组，仍只按所有者那组算，不会叠加。

### 网络管理

| 命令                 | 用途          | 英文全称                                                                        | 示例                         |
| ------------------ | ----------- | --------------------------------------------------------------------------- | -------------------------- |
| `ping`             | 测试网络连通性     | **Packet InterNet Groper**                                                  | `ping google.com`          |
| `curl` / `wget`    | 下载网络资源      | `curl`: **Client URL** / `wget`: **Web Get**                                | `curl https://example.com` |
| `ifconfig` / `ip`  | 查看 / 配置网络接口 | `ifconfig`: **interface configuration** / `ip`: **iproute2**（工具集名称，无单独缩写全称） | `ip a`                     |
| `netstat` / `ss`   | 查看网络连接      | `netstat`: **network statistics** / `ss`: **socket statistics**             | `netstat -tuln`，`ss -tuln` |
| `traceroute`       | 路由追踪        | **Trace Route**                                                             | `traceroute google.com`    |
| `nslookup` / `dig` | DNS 查询      | `nslookup`: **name server lookup** / `dig`: **domain information groper**   | `nslookup baidu.com`       |
| `telnet` / `nc`    | 测试端口连接      | `telnet`: **Teletype Network** / `nc`: **netcat**（工具名，无拆分全称）                | `nc -zv 127.0.0.1 80`      |

#### 查看端口占用
在 Linux 中可以使用多种方法来查看端口是否被占用：

- **`netstat`**：使用 `netstat -tuln | grep :<端口号>`
- **`lsof`**：使用 `lsof -i :<端口号>` 查看端口占用情况
- **`ss`**：使用 `ss -tuln | grep :<端口号>`
- **`netcat`**：使用 `nc -zv 127.0.0.1 <端口号>`
- **`fuser`**：使用 `fuser <端口号>/tcp`

### 进程管理

| 命令 | 用途 | 示例 |
|---|---|---|
| `ps` | 查看进程 | `ps aux` |
| `top` / `htop` | 实时进程监控 | `top`（`htop` 更美观） |
| `kill` | 终止进程 | `kill 1234` |
| `killall` | 按名称终止进程 | `killall firefox` |
| `nice` / `renice` | 设置进程优先级 | `nice -n 10 ./run.sh` |
| `bg` / `fg` | 后台/前台任务切换 | `fg %1` |
| `jobs` | 查看当前 shell 的作业 | `jobs` |

### 磁盘与文件系统管理

| 命令                 | 用途            | 英文全称                                         | 示例                     |
| ------------------ | ------------- | -------------------------------------------- | ---------------------- |
| `df`               | 查看磁盘空间        | disk free                                    | `df -h`                |
| `du`               | 查看目录 / 文件大小   | disk usage                                   | `du -sh /var/log`      |
| `mount` / `umount` | 挂载 / 卸载设备     | mount / unmount                              | `mount /dev/sdb1 /mnt` |
| `lsblk`            | 查看磁盘分区结构      | list block devices                           | `lsblk`                |
| `blkid`            | 查看设备 UUID 等信息 | block id                                     | `blkid`                |
| `fdisk` / `parted` | 分区工具          | fdisk: fixed disk / parted: partition editor | `fdisk /dev/sda`       |
| `mkfs`             | 格式化文件系统       | make file system                             | `mkfs.ext4 /dev/sdb1`  |
| `fsck`             | 检查并修复文件系统     | file system check                            | `fsck /dev/sda1`       |

### 软件包管理

#### APT（Ubuntu/Debian）
| 命令 | 用途 | 示例 |
|---|---|---|
| `apt update` | 更新软件源 | `sudo apt update` |
| `apt upgrade` | 升级系统包 | `sudo apt upgrade` |
| `apt install` | 安装软件 | `sudo apt install vim` |
| `apt remove` | 删除软件 | `sudo apt remove nginx` |
| `dpkg -i` | 安装 .deb 包 | `sudo dpkg -i pkg.deb` |

#### YUM（CentOS/Fedora）
yum（Yellow dog Updater, Modified）是一个在 Fedora 和 RedHat 以及 SUSE 中的 Shell 前端软件包管理器。

基于 RPM 包管理，能够从指定的服务器自动下载 RPM 包并且安装，可以自动处理依赖性关系，并且一次安装所有依赖的软件包，无须繁琐地一次次下载、安装。

```bash
- 1. 列出所有可更新的软件清单命令：yum check-update

- 2. 更新所有软件命令：yum update

- 3. 仅安装指定的软件命令：yum install <package_name>

- 4. 仅更新指定的软件命令：yum update <package_name>

- 5. 列出所有可安裝的软件清单命令：yum list

- 6. 删除软件包命令：yum remove <package_name>

- 7. 查找软件包命令：yum search <keyword>

- 8. 清除缓存命令:
    - yum clean packages: 清除缓存目录下的软件包
    - yum clean headers: 清除缓存目录下的 headers
    - yum clean oldheaders: 清除缓存目录下旧的 headers
    - yum clean, yum clean all (= yum clean packages; yum clean oldheaders) :清除缓存目录下的软件包及旧的 headers
```

## 常用软件

### 安装方式

```bash
sudo dpkg -i example.deb
sudo apt --fix-broken install  # 尝试安装缺失的依赖包，或移除冲突的软件包
```

### VIM
Vim 是一款强大的文本编辑器，以下是一些最常用的快捷键：

#### 启动与退出
- **启动 Vim**：在终端输入 `vim filename` 来打开或创建一个文件，其中 `filename` 是你要操作的文件名。若文件不存在，Vim 会创建一个新文件；若已存在，则会打开该文件
- **退出 Vim**
  - **:q**：在命令模式下输入此命令，如果文件未被修改，可直接退出 Vim
  - **:q!**：当你对文件进行了修改但不想保存，想强制退出时，使用此命令
  - **:wq**：若你希望保存对文件所做的修改并退出 Vim，可输入该命令
  - **ZZ**：这是 `:wq` 的快捷键，在命令模式下按下 `Shift` 和 `Z` 两次，也能实现保存并退出

#### 模式切换
- **插入模式**：在命令模式下，按下 `i` 可在当前光标位置前插入文本；按下 `I` 能在当前行的行首插入；按下 `a` 在当前光标位置后插入；按下 `A` 在当前行的行尾插入；按下 `o` 在当前行下方新建一行并进入插入模式；按下 `O` 在当前行上方新建一行并进入插入模式
- **退出插入模式**：按下 `Esc` 键、`Ctrl + [` 组合键或者 `Ctrl + C` 组合键，都能从插入模式回到命令模式

#### 光标移动
- **基本移动**：在命令模式下，`h` 键使光标向左移动一个字符；`j` 键让光标向下移动；`k` 键使光标向上移动；`l` 键使光标向右移动
- **单词间移动**：`w` 键将光标移动到下一个单词的开头；`b` 键把光标移动到上一个单词的开头；`e` 键使光标移动到当前单词或下一个单词的结尾
- **行内移动**：按下数字 `0` 可将光标移动到当前行的行首；按下 `$` 键能把光标移动到当前行的行尾
- **文件内移动**：`gg` 键让光标移动到文件的第一行；`G` 键使光标移动到文件的最后一行

#### 文本编辑
- **删除操作**：`dd` 用于删除当前行；`dw` 删除光标所在位置到当前单词结尾的内容；`x` 删除光标所在位置的字符
- **复制与粘贴**：`yy` 复制当前行；`p` 在光标所在位置之后粘贴复制的内容；`P` 在光标所在位置之前粘贴
- **撤销与重做**：`u` 用于撤销上一步操作；`Ctrl + r` 重做上一步被撤销的操作

#### 搜索与替换
- **搜索**：在命令模式下输入 `/pattern` 向前搜索指定的模式（`pattern` 是你要搜索的内容）；输入 `?pattern` 向后搜索。使用 `n` 跳转到下一个匹配项，`N` 跳转到上一个匹配项
- **替换**：输入 `:%s/old/new/g` 可在整个文件中把所有的 `old` 替换为 `new`；若只想替换当前行的匹配项，使用 `:s/old/new/g`

![vi / vim 快捷键速查表](https://hanphone.top/gh/HanphoneJan/public-pictures/linux/vi-vim快捷键速查.gif)

### VSCode
在 windows 中使用 vscode remote，连接虚拟机即可

vim 可以集成到 vscode 中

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

### wget
一般已经安装

### curl
一般已经安装

### GIT
#### 与 github 连接
```bash
ssh -vT git@github.com  // 刷新ssh
sudo vim /etc/hosts   // 添加或者修改ip
```

#### 代码管理
```bash
git intial
git remote add/remove
git commit
git push
git clone 从远程库克隆
```

#### GitHub Desktop
```shell
sudo apt update && sudo apt upgrade
wget https://github.com/shiftkey/desktop/releases/download/release-3.4.13-linux1/GitHubDesktop-linux-amd64-3.4.13-linux1.deb
sudo dpkg -i GitHubDesktop-linux-3.1.7-linux1.deb
```

#### Failed to connect to github.com port 443: 拒绝连接（Connection refused）
```shell
sudo apt update
sudo apt install openssh-server
```

### OpenSSH

一般 linux 发行版中已经预装。

#### 远程登录 (`ssh`)

这是最常用的命令，基本格式为：`ssh [选项] [用户名@]服务器地址`。

*   **密码登录**：
```bash
ssh root@192.168.1.100
```
（`root` 为用户名，`192.168.1.100` 为服务器 IP）。首次连接会提示验证主机指纹，输入 `yes` 确认即可。

*   **指定端口**：若服务器 SSH 端口非默认的 22，使用 `-p` 参数。
```bash
ssh -p 2222 user@example.com
```

*   **执行远程命令**：在 `ssh` 命令后直接附加命令，执行后即退出。
```bash
ssh user@example.com ls -la /home/user
```

#### 文件传输

*   **`scp`（复制文件）**：用法类似 `cp` 命令。
```bash
# 将本地文件复制到远程服务器
scp /path/to/local/file user@example.com:/path/to/remote/

# 从远程服务器复制文件到本地
scp user@example.com:/path/to/remote/file /path/to/local/
```

*   **`sftp`（交互式文件传输）**：建立类似 FTP 的会话，进行文件管理。
```bash
sftp user@example.com
```

#### 配置密钥认证

相比密码，密钥认证更安全、更方便。

1.  **生成密钥对**：在**本地**终端执行。
```bash
ssh-keygen -t ed25519
```
*   `-t ed25519` 指定密钥类型，是目前推荐的安全算法。如设备不支持，可用 `ssh-keygen -t rsa -b 4096`。
*   按提示选择保存路径（默认 `~/.ssh/id_ed25519`）和设置**密码短语**（可选但建议设置，增加私钥安全性）。

2.  **将公钥添加到远程服务器**：执行以下命令，将公钥（`.pub` 文件）内容复制到远程服务器的 `~/.ssh/authorized_keys` 文件中。
```bash
ssh-copy-id user@example.com
```
*   如果服务器端口非 22，需指定端口：`ssh-copy-id -p 2222 user@example.com`。

#### 预设配置

创建或编辑本地 `~/.ssh/config` 文件，可为不同服务器预设连接参数，简化命令。
```
Host myserver
    HostName 192.168.1.100  # 服务器IP或域名
    User myusername         # 登录用户名
    Port 2222               # SSH端口
    IdentityFile ~/.ssh/id_ed25519 # 指定私钥文件
```
配置后，只需执行 `ssh myserver` 即可。

### telnet

`telnet` 是一个历史悠久的命令行工具，主要用于远程登录或测试网络服务的端口连通性。

不过需要特别留意：**`telnet` 在传输数据（包括密码）时是明文，没有任何加密，非常不安全**。因此，**绝对不要在生产环境或涉及敏感信息的场景中使用**。它的价值更多在于网络排障，并且正被更安全的 `ssh` 所取代。

下面是它的基本使用方法。

#### 安装 Telnet 客户端

大多数系统不会默认安装它，需要手动启用。

| 操作系统                  | 安装方法                                                                 |
| :------------------------ | :----------------------------------------------------------------------- |
| **Windows**               | 打开“控制面板” -> “程序” -> “启用或关闭 Windows 功能” -> 勾选 **“Telnet 客户端”** -> 确定。 |
| **Linux (Debian/Ubuntu)** | 执行命令：`sudo apt-get install telnet`                                   |
| **Linux (CentOS/RHEL)**   | 执行命令：`sudo yum install telnet`                                       |
| **macOS**                 | 执行命令（需先安装 Homebrew）：`brew install telnet`                      |

#### 连接到服务器

在终端或命令提示符中，使用以下格式：
```bash
telnet [主机名或IP地址] [端口号]
```
*   例如，测试 `192.168.1.100` 的 `80` 端口是否开放：
```bash
telnet 192.168.1.100 80
```
*   如果目标是默认的 Telnet 端口 `23`，可以省略端口号。
```bash
telnet example.com
```
连接成功后，你会进入远程系统的命令行界面。在这里，你可以像在本地一样输入并执行命令。例如，连接到一个 HTTP 服务后，可以手动发送一个简单的请求来测试：
```http
GET / HTTP/1.1
Host: example.com
```
（输入完 `Host` 行后，需要**按两次回车**来发送请求。）

可以在连接时使用一些选项：

*   **`-l <用户名>`**：指定登录用户名。
```bash
telnet -l myusername example.com
```
*   **`-d`**：开启调试模式，显示详细的连接过程，用于排障。
```bash
telnet -d example.com 80
```

#### 退出 Telnet 会话

退出 `telnet` 需要两步：

1.  按下 **`Ctrl + ]`** 组合键。这会立刻脱离当前的远程会话，回到 `telnet` 自己的命令提示符下（显示为 `telnet>`）。
> **注意**：这个操作不会关闭连接，只是让你进入 `telnet` 的命令模式。

2.  在 `telnet>` 提示符后，输入 **`quit`** 或 **`close`** 并按回车，即可完全退出。
```text
telnet> quit
```
在 `telnet` 命令模式下，还可以使用 `open`（连接新主机）和 `status`（查看会话状态）等命令。

## 其他配置

### 换源

下载一些大文件尽量找镜像网站

#### 常用镜像网站
```bash
清华大学 https://mirrors.tuna.tsinghua.edu.cn/
华为云 https://mirrors.huaweicloud.com/
```

各镜像的换源说明和同步状态在帮助页上，以清华为参考：[ubuntu | 镜像站使用帮助 | 清华大学开源软件镜像站](https://mirrors.tuna.tsinghua.edu.cn/help/ubuntu/)

#### Ubuntu 24.04 换源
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

### 创建桌面快捷方式
本质上创建的是符号链接；相对路径怎么解析、目标删了会怎样，见上面的「软链接与硬链接」。

[『ubuntu使用」在桌面建立一个文件夹的快捷方式 - 奥卡修罗 - 博客园](https://www.cnblogs.com/aocshallo1/p/18718667)

```bash
ln -s /home/hanphone/ros2_ws /home/hanphone/桌面/ros2_ws
```

注意权限

字体安装

### PostgreSQL
#### 卸载 PostgreSQL 的步骤
1. 打开 SSH 命令行终端
2. 运行以下命令，以从 Ubuntu 中删除 PostgreSQL：`sudo apt-get --purge remove postgresql`
3. 删除相关的安装：`sudo apt-get --purge remove postgresql*`
4. 删除配置及文相关件：`sudo rm -r /etc/postgresql/`
5. 删除用户和所在组：`sudo userdel -r postgres`

## 故障排查

排障的顺序比命令本身重要：先确认现象的范围（一台机器、一个进程，还是一条连接），再选工具；先看一段时间的趋势（连续采样），而不是拿 `top` 扫一眼的瞬时值下结论。下面按「症状 → 先看什么 → 命令」组织，只说该看哪一列，不贴输出。

### 负载高但 CPU 不高

**症状**：`uptime` 的 load average 长期在两位数，`top` 里 CPU 却有大半 idle，机器照样卡。

第一件事是把 load 和核数放在一起看：

```bash
uptime
nproc
```

load average 是「过去 1、5、15 分钟处于可运行（runnable）或不可中断睡眠（uninterruptible sleep）状态的进程平均数」，它统计的是有多少任务在排队，不是 CPU 有多忙。4 核机器上 load 4.0 大约等于刚好跑满，load 8.0 表示平均有一半任务在排队；但排队的原因可能是等磁盘，不是等 CPU。所以看的是 `load / nproc` 的比值，不是绝对值。

```bash
vmstat 1
```

`vmstat` 的第一行是开机以来的平均值，从第二行起才是当前采样，拿第一行下结论是最常见的误判。看三组列：

- `r`：等待运行队列的长度。持续大于核数，说明 CPU 真的排不上队，这时通常 `us` 或 `sy` 也高。
- `b`：处于不可中断睡眠的进程数。大于 0 且持续不掉，说明有进程卡在 IO 上，典型的是磁盘或者 NFS（Network File System，网络文件系统）挂载。
- `wa`：CPU 花在等待 IO 上的时间百分比。`wa` 高配 `b` 高是 IO 瓶颈；`wa` 很低而 load 很高，往下看内存（`si`、`so` 是否非零）和锁竞争。

三条路各自的去向：CPU 排队看「CPU 高」；IO 等待看「磁盘」；`si`、`so` 持续非零且 `free` 的 `available` 很低，看「内存」。

**坑**：load 把不可中断睡眠也算进去，所以一块坏盘或者一个卡住的 NFS 挂载就能把 load 拉到几十，而 CPU 完全空闲。这时找 D 状态进程比看 CPU 有用：

```bash
ps -eo pid,stat,wchan:32,cmd | awk '$2 ~ /^D/'
```

`wchan` 是进程睡在内核的哪个函数里，一眼能看出是文件系统、块设备还是网络。

### CPU 高

**症状**：`top` 里 `%Cpu(s)` 的 `us` 或 `sy` 贴着 100，命令敲下去要等。

```bash
top                 # 进去按 P 按 CPU 排序，按 1 展开每个核
top -Hp <pid>       # 把这个进程拆成线程看
pidstat -u 1        # 每秒一行，适合留证据
```

- `top` 里按 `P` 按 CPU 占用排序（默认就是，被按过 `M` 之后要按回来），按 `1` 展开成每个逻辑核，能看出是单核打满还是全部打满。单核打满往往是单线程死循环或者一把大锁。
- `top -Hp <pid>` 把目标进程展开成线程。Linux 的线程在调度器眼里就是一个个 task，吃满一个核的 TID 拿到后可以 `printf '%x\n' <tid>` 转成十六进制，去 `jstack`（Java）或 `gdb`（C/C++）里对栈。
- `pidstat -u 1` 每秒输出一行，能看出是持续跑满还是周期性尖峰，比 `top` 的滚动屏幕适合贴进事故记录。

```bash
perf top
```

`perf top` 按函数聚合采样，直接看时间花在哪个符号上；需要装 `perf`，并且 `kernel.perf_event_paranoid` 太严时普通用户看不到内核符号。

判断方向：`us` 高是用户态代码在烧 CPU；`sy` 高多半是系统调用太频繁（大量小 `read`、`write`，频繁上下文切换），`vmstat 1` 的 `cs`（上下文切换）和 `in`（中断）会同步变高；`st` 高是虚拟机被宿主机抢走了 CPU，客户机里怎么优化都没用，这一条在云主机和 VMware 里很常见。

### 内存

**症状**：`free` 显示剩余很少；或者进程莫名其妙消失，日志里找不到退出记录。

```bash
free -h
ps aux --sort=-%mem | head
dmesg -T | grep -i oom
```

- `free` 看第二行的 `available`，不是 `free` 那一列。`buff/cache` 是内核拿来做文件缓存的内存，内存紧张时可以回收，所以「free 只剩 200M」通常不是问题；`available` 才是估算出来还能交给新进程的量。
- `%mem` 是进程的 RSS（Resident Set Size，常驻物理内存）占比。`ps` 按进程统计，共享库和共享内存会被重复计入，想看真实分摊用 `smem` 的 PSS（Proportional Set Size，按比例分摊的常驻内存）。
- OOM Killer（Out Of Memory Killer）杀进程时会在内核日志里留一行 `Out of memory: Killed process`，`dmesg -T` 把时间戳转成本地时间，`-b` 只看本次启动。进程「无故消失」优先查这里。

**坑**：

- 判断内存泄漏看趋势不看瞬时值：`pidstat -r 1`，或者循环 `ps -o rss= -p <pid>`。RSS 单调上升才是泄漏，涨上去又落回来多半是缓存。
- `available` 见底之后，一次大批量读文件就会触发页缓存回收，磁盘 IO 突然起来，表面上是「内存问题」，实际表现成 IO 抖动。
- 容器里 `free` 读的是宿主机的 `/proc/meminfo`，看容器自己的额度要去 cgroup（v2 的路径在 `/sys/fs/cgroup/` 下）：`memory.max` 是上限，`memory.current` 是当前用量。

### 磁盘

**症状**：写文件报 `No space left on device`，但 `df -h` 看着还有空间；或者 IO 一直满载，所有命令都变慢。

```bash
df -h
df -i
du -sh * | sort -h
```

- `df -h` 看容量，`df -i` 看 inode。**空间满和 inode 满报的是同一个错误**，修法完全不同：inode 满通常是某个目录堆了几十万个小文件（session、缩略图、邮件队列、没清理的临时文件），删掉一批就恢复；扩盘对 inode 满没有帮助，ext4 的 inode 总数在 `mkfs` 那一刻就定死了。
- `du -sh * | sort -h` 从当前目录逐层往下找，`sort -h` 认 `1.2G` 这种单位。注意两件事：`*` 不匹配隐藏文件（要连隐藏目录一起算就用 `du -sh .[!.]* *`）；`du` 统计的是磁盘占用（块），和 `ls -l` 的文件大小不是一回事，稀疏文件和硬链接都会让两者对不上。

```bash
lsof +L1
```

`+L1` 列出链接计数小于 1 的已打开文件，也就是已经被 `rm` 掉、但还有进程握着文件描述符的那些。这是「`df` 说满了、`du` 加起来却差很多」最常见的原因：日志删了，写日志的进程没重启，空间要等 fd 关闭才释放。正确的处理是让那个进程重开日志（重启，或者 `systemctl reload`），或者 `truncate` 它还在写的文件，而不是继续删别的东西。

```bash
iostat -x 1
```

重点两列：`%util` 是设备处于忙碌状态的时间比例，`await` 是平均每次 IO 的等待时间（毫秒）。`%util` 接近 100 说明设备一直有活；但 SSD（Solid State Drive，固态硬盘）和 NVMe（Non-Volatile Memory Express）盘能并行处理多个请求，`%util` 会虚高，这时更要看 `await` 和队列长度 `aqu-sz`。`r/s`、`w/s` 不高而 `await` 很大，通常是单次 IO 太大或者云盘被限速。和 `vmstat` 一样，第一行是开机以来的平均值。

### 端口与连接

**症状**：服务起不来，报 `Address already in use`；或者能连上但很慢、连接数异常增长。

基础的「谁占着这个端口」在「查看端口占用」里列过（`netstat`、`lsof`、`ss`、`nc`、`fuser`），这里补的是连接状态和延迟分段：

```bash
ss -tulnp
lsof -i :<端口>
ss -s
```

- `ss -tulnp`：`t` 是 TCP、`u` 是 UDP、`l` 只看 listening、`n` 用数字端口、`p` 带进程。查「8080 被谁占了」它最快；`lsof -i :8080` 在还要看 fd、用户、打开的文件时才更直观。`-p` 要看别的用户的进程需要 root。
- `ss -s` 给的是汇总：总连接数、各 TCP 状态计数。`TIME-WAIT` 多说明短连接太多，是正常现象但会吃掉本地端口；`CLOSE-WAIT` 多说明对端已经关了、应用自己没 `close()`，这是代码问题，调内核参数没用。
- 进程在容器里、`ss` 看不到时，到宿主机上用 `nsenter -t <pid> -n ss -tulnp` 进它的网络命名空间看。

连接慢的时候分段：

```bash
curl -v --connect-timeout 5 https://example.com/
curl -o /dev/null -s -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\n' https://example.com/
```

`-v` 的输出是一条时间线：`Trying <ip>...` 之前是 DNS（Domain Name System）解析，`Connected to` 是 TCP（Transmission Control Protocol）握手完成，`SSL/TLS connection` 是 TLS（Transport Layer Security）握手，`< HTTP/1.1 200` 是首字节到达。哪一段停住就是哪一层的问题：

- 卡在 DNS：`dig` 或 `nslookup` 单独测，临时用 `--resolve` 绕过解析。
- 卡在 TCP：端口不通或 SYN 被丢，用 `nc -zv host port` 复现，再看防火墙和云安全组。
- 卡在 TLS：证书链、SNI、协议版本，用 `openssl s_client -connect host:443 -servername host` 看握手细节。
- 连上了但迟迟没有首字节：服务端处理慢，不是网络问题，回去看 CPU 和日志。

### 网络质量

**症状**：能 ping 通但丢包、延迟抖；或者只有一个方向慢。

```bash
ip addr
ping -c 10 <host>
mtr -rw <host>
```

- `ip addr` 先确认地址、网卡状态（`UP`）、是不是拿到了预期网段的 IP。虚拟机里网卡名（`ens33`、`ens160`）和宿主机对不上是常事。
- `ping` 看丢包率和 RTT（Round-Trip Time，往返时延）抖动（`mdev`）。ICMP（Internet Control Message Protocol，互联网控制报文协议）经常被限速或屏蔽，ping 不通不代表服务不通，ping 通也不代表 TCP 正常。
- `mtr` 是 ping 加 traceroute，逐跳看丢包。判断方法：**只有某一跳丢、后面几跳正常，那一跳多半只是不响应 ICMP**；从某一跳开始一直丢到终点，才是链路问题。

```bash
sudo tcpdump -i any -nn port 8080
sudo tcpdump -i any -nn -c 100 -w /tmp/cap.pcap port 8080
```

- `-i any` 抓所有网卡，`-nn` 不做地址和端口反解，不然抓包会被 DNS 拖慢。
- 需要 root 或 `CAP_NET_RAW`，容器里一般没有这个 capability。
- 生产上别随手抓：`-w` 落盘要配 `-c`（包数）或 `-C`、`-W`（按大小轮转）限住，否则几分钟就能把磁盘写满；包里还带着明文密码、Cookie 和业务数据，抓完要按敏感数据处理。

### 日志

**症状**：服务行为不对，但说不清从哪一刻开始。

```bash
journalctl -u <服务> -f
journalctl -u <服务> --since "10 min ago"
journalctl -p err -b
tail -f /var/log/<app>.log
grep -i -E 'error|fail|timeout' /var/log/<app>.log | tail -50
```

- systemd 管的服务优先用 `journalctl -u`，它比日志文件多了启动、停止、退出码这些元信息，能直接对上「服务是不是刚重启过」。
- `-p err` 是优先级过滤（`emerg`、`alert`、`crit`、`err` 依次递减），`-b` 限定本次启动；两个一起用能滤掉重启前那一堆旧错误。
- `journalctl` 默认可能不持久化：`/var/log/journal` 不存在时日志只在内存里，重启即失。要留证据先确认 `Storage=persistent`。
- 应用自己写的日志用 `tail -f`，但 logrotate 之后 `-f` 跟的还是旧 inode（文件已经被改名），要跨轮转就用 `tail -F`。

### 进程

**症状**：进程不见了、僵死、或者杀不掉。

```bash
ps -ef
pstree -p
kill -15 <pid>
kill -9 <pid>
```

- `ps -ef` 看全量（`-e` 所有进程、`-f` 全字段），找 PID 和 PPID；`pstree -p` 按父子关系画成树，回答「是谁把它拉起来的」比 `ps` 直观得多。
- `kill` 默认发 `-15`，也就是 `SIGTERM`。进程可以捕获它做清理：关连接、落盘、删临时文件、通知下游。**先 TERM，等几秒，还在再 KILL**。
- `-9`（`SIGKILL`）由内核直接摘掉进程，它没有任何机会做事：缓冲区里的日志会丢，锁和临时文件会留下，数据库下次启动可能要做恢复。只对确实不响应 TERM 的进程用。
- 杀不掉通常是两种情况：僵尸进程（`Z` 状态）已经死了，`kill` 对它无效，要处理它的父进程（父进程 `wait` 之后才消失）；D 状态的进程卡在内核里，`SIGKILL` 也要等那次 IO 返回才生效。
- 按名字批量杀用 `pkill -f <pattern>`，但 `-f` 匹配整条命令行，很容易误伤（自己的 `ssh` 会话、`grep` 自己）。先 `pgrep -af <pattern>` 看一眼列表再动手。

### 速查表

| 现象 | 第一眼看什么 | 常用命令 | 常见原因 |
|---|---|---|---|
| 机器卡，load 高但 CPU 空闲 | `vmstat` 的 `b` 和 `wa` | `uptime`、`nproc`、`vmstat 1` | 磁盘或 NFS 卡住、D 状态进程 |
| CPU 打满 | 哪个进程、哪个线程 | `top`（按 P）、`top -Hp`、`perf top` | 死循环、正则回溯、GC、系统调用过多 |
| 内存越来越少 | `available` 与 OOM 日志 | `free -h`、`ps aux --sort=-%mem`、`dmesg -T` | 泄漏、缓存不回收、容器限额 |
| 写文件报空间不足 | 是容量还是 inode | `df -h`、`df -i` | 小文件太多、日志没清 |
| `df` 满但 `du` 对不上 | 被删仍打开的文件 | `lsof +L1` | 日志删了、进程没重启 |
| IO 慢 | `%util` 与 `await` | `iostat -x 1` | 磁盘饱和、单次 IO 过大、云盘限速 |
| 端口被占 | 谁在 listen | `ss -tulnp`、`lsof -i :端口` | 旧进程没退、重复启动 |
| 连不上或连接慢 | DNS、TCP、TLS、首字节哪一段 | `curl -v`、`ss -s` | 解析失败、防火墙、证书、后端慢 |
| 网络丢包 | 逐跳丢在哪 | `ping`、`mtr -rw` | 链路拥塞、ICMP 限速、网卡错误 |
| 服务异常但没头绪 | 最近的错误日志 | `journalctl -u 服务 -p err -b` | 配置错误、依赖不可用、OOM |
