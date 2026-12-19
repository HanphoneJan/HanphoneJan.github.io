---
---
# Linux 系统操作 - 寒枫

日常高频命令、命令背后的原理和故障排查。装系统、VMware 虚拟机、换源、软件安装这类一次性环境配置，见 [Ubuntu 环境与虚拟机配置](./Ubuntu环境与虚拟机配置.md)。

## 怎么用这篇文档

### 场景索引

| 我要做什么 | 先看 | 常用命令 |
|---|---|---|
| 看当前在哪、目录里有什么 | [文件与目录](#文件与目录) | `pwd`、`ls` |
| 建 / 删 / 复制 / 移动文件或目录 | 同上 | `touch`、`mkdir`、`cp`、`mv`、`rm` |
| 看文件内容、追日志 | [查看搜索与打包](#查看搜索与打包) | `cat`、`less`、`head`、`tail -f`、`grep` |
| 在文件里搜关键字、按名字找文件 | 同上 | `grep -rn`、`find` |
| 打包、解压 | 同上 | `tar -czvf`、`tar -xzvf` |
| 文件执行不了、改权限、改所有者 | [权限与用户](#权限与用户) | `chmod`、`chown` |
| 搞清软链接 / 硬链接、inode | [软链接与硬链接](#软链接与硬链接) | `ln`、`ln -s`、`readlink` |
| 查进程、杀进程、看资源占用 | [进程与作业](#进程与作业) | `ps aux`、`top`、`kill` |
| 查端口被谁占、测网络通不通 | [网络与端口](#网络与端口) | `ss -tulnp`、`lsof -i :端口`、`curl` |
| 看磁盘空间、挂载磁盘 | [磁盘与文件系统](#磁盘与文件系统) | `df -h`、`du -sh`、`mount` |
| 装 / 删软件，重启服务、查日志 | [软件包、服务与日志](#软件包服务与日志) | `apt`、`systemctl`、`journalctl` |
| 改环境变量、让 `.bashrc` 生效 | [环境变量与 Shell 配置](#环境变量与-shell-配置) | `export`、`source` |
| 编辑文件、Git、远程登录传文件 | [常用软件](#常用软件) | `vim`、`git`、`ssh`、`scp` |
| 机器卡、CPU / 内存 / 磁盘 / 网络异常 | [故障排查](#故障排查) | 先翻到文末「速查表」 |
| 忘了一个命令怎么拼、容易混 | [附录](#附录) | 英文全称、易混对比、易错点 |
| 装 Ubuntu、VMware、换源、修虚拟机 | [Ubuntu 环境与虚拟机配置](./Ubuntu环境与虚拟机配置.md) | 另一篇 |

### 记忆总纲

- **一条命令 = 动词 + 选项 + 对象。** 动词是命令名，选项几乎都是英文单词首字母，对象是文件、目录、进程或端口。
- **先记英文全称，再记缩写。** `pwd` = print working directory，`df` = disk free，`ss` = socket statistics。会读就会拼。
- **路径五个符号：** `.` 当前目录，`..` 上一级目录，`~` 主目录，`/` 根目录，`cd -` 回到上一次所在的目录。
- **卡住时的四个出口：** `Ctrl+C` 中断当前进程，`q` 退出 `less` / `man` 分页，`:q!` 不保存退出 Vim，`man 命令` 或 `命令 --help` 查用法。
- **同一个选项在不同命令里含义不同**（`-h` 在 `ls/df/du` 是 human-readable，在 `tar` 是 help），别死背，记「常见含义 + 现查」。

## 一切皆文件

Linux 把绝大多数资源都抽象成文件：普通文件、目录、磁盘、终端、套接字、管道。只要某个资源支持「打开、读取、写入、关闭」这组核心操作，操作系统就会把它封装成文件，并分配一个唯一的文件描述符（File Descriptor，FD）来管理。

这条设计贯穿全篇：

- 普通读写、重定向 `>`、往设备写数据走的是同一套接口。
- 「日志删了但磁盘空间不释放」查的是还握着该文件 fd 的进程（`lsof +L1`），不是文件名。
- 权限、inode、硬链接与软链接，动的都是「目录项 → inode → 数据块」这条链上的某一环。

## 文件与目录

| 命令 | 英文全称 | 用途 | 常用写法 | 记忆点 |
|---|---|---|---|---|
| `pwd` | print working directory | 显示当前路径 | `pwd` | print + working directory |
| `ls` | list | 列出目录内容 | `ls -lah` | list；`-a` 含 `.` 开头的隐藏文件，`-l` 长格式，`-h` 人类可读 |
| `cd` | change directory | 切换目录 | `cd /var/log`、`cd ..` | change；不带参数回主目录，`cd -` 回上一次目录 |
| `mkdir` | make directory | 创建目录 | `mkdir -p a/b/c` | make directory；`-p` 递归创建多级、目录已存在也不报错 |
| `rmdir` | remove directory | 删除空目录 | `rmdir empty/` | 只能删空目录，目录里有东西用 `rm -r` |
| `touch` | touch | 创建空文件 / 修改时间戳 | `touch file.txt` | 文件不存在就建空文件，存在就更新时间 |
| `cp` | copy | 复制文件或目录 | `cp a.txt b.txt`、`cp -r dir1/ dir2/` | copy；复制目录要加 `-r` |
| `mv` | move | 移动或重命名 | `mv old.txt new.txt` | move；同目录内就是改名 |
| `rm` | remove | 删除文件或目录 | `rm file.txt`、`rm -rf dir/` | remove；`-r` 递归，`-f` 强制，删了没有回收站 |
| `ln` | link | 创建链接 | `ln a b`、`ln -s a b` | 默认硬链接，加 `-s` 是软链接 |

补充说明：

- `ls` 的绿色是可执行文件，颜色由 `LS_COLORS` 控制，**脚本里不要靠颜色判断类型**。
- `mkdir -p` 同时能避免「父目录不存在」和「目录已存在」两种报错，写脚本时优先用。
- `cp -r dir1/ dir2/` 在 `dir2` 不存在时把 `dir1` 复制成 `dir2`；`dir2` 已存在时会在里面建 `dir2/dir1`。
- `mv` 跨文件系统移动时实际是「复制 + 删除」，会慢，也依赖目标分区空间。
- 通配符 `*` 不匹配隐藏文件（`.` 开头）；要看隐藏文件显式写 `.[!.]*` 或用 `ls -a`。
- `clear` 清屏，`sudo reboot` 重启；退出当前 shell 用 `exit` 或 `Ctrl+D`。

软链接和硬链接的区别、怎么排查断链，见下一节[软链接与硬链接](#软链接与硬链接)。

## 查看搜索与打包

### 查看文件

| 命令 | 用途 | 示例 | 记忆点 |
|---|---|---|---|
| `cat` | 查看小文件内容、合并文件、创建简单文件 | `cat file.txt` | concatenate；大文件别用，会刷屏 |
| `less` | 分页查看，可上下翻 | `less file.txt` | 按 `q` 退出，`/` 搜索；`more` 是更早的分页工具 |
| `head` | 查看前 N 行 | `head -n 10 file.txt` | 头 |
| `tail` | 查看后 N 行或实时追踪 | `tail -n 20 file.txt`、`tail -f file.txt` | 尾；`-f` 追日志，`-F` 跨 logrotate 追踪 |
| `wc` | 统计行数 / 单词数 / 字节数 | `wc -l file.txt` | word count；`-l` 行数，`-w` 词数，`-c` 字节 |
| `file` | 看文件真实类型 | `file image.jpg` | 按内容判断，不看扩展名 |
| `grep` | 在文本里搜关键字 | `grep "error" file.log` | 详见下方 |
| `find` | 按条件找文件 | `find /etc -name "*.conf"` | 按文件名 / 类型 / 时间找，详见下方 |

### grep 和 find

`grep` 在**文件内容**里找，`find` 按**文件属性**找。两个都常用：

```bash
grep -rn "error" /var/log/app/       # -r 递归目录，-n 显示行号
grep -i -E 'error|fail|timeout' app.log   # -i 忽略大小写，-E 用扩展正则
find /etc -name "*.conf"             # 按文件名
find . -type f -name "*.log"         # -type f 只找普通文件，d 是目录，l 是软链接
find . -type l                       # 找所有软链接
find . -xtype l                      # 只找悬空的软链接
sudo find /usr -type d -name "*gz*" 2>/dev/null   # 2>/dev/null 丢掉权限不足的报错
```

### 管道与重定向

| 写法 | 作用 | 示例 |
|---|---|---|
| `\|` | 把前一个命令的输出交给后一个命令当输入 | `ps aux \| grep python` |
| `>` | 把输出写入文件，**覆盖原内容** | `echo hello > a.txt` |
| `>>` | 把输出追加到文件末尾 | `echo hello >> a.txt` |
| `2>` | 把错误输出（stderr）写入文件 | `cmd 2> err.log` |
| `2>&1` | 把错误输出合并到标准输出 | `cmd > all.log 2>&1` |
| `/dev/null` | 黑洞设备，丢掉输出 | `find / -name foo 2>/dev/null` |

- `>` 开头的文件会由当前 shell 先创建，所以 `sudo cmd > /root/out` 仍可能报权限不足；要写无权目录时用 `cmd | sudo tee /root/out`（追加用 `tee -a`）。
- `grep` 本身也是命令，`ls | grep txt` 是「在 `ls` 的输出里找包含 txt 的行」，不是搜索文件内容。

### 压缩和解压

`tar` 的 `-xzvf` 是选项组合，拆开记：

- `-x`：**extract**（提取 / 解压），打包用 `-c`（create）。
- `-z`：**gzip**，处理 `.tar.gz` / `.tgz`；`.tar.bz2` 换成 `-j`，`.tar.xz` 换成 `-J`。
- `-v`：**verbose**，打印正在处理的文件。
- `-f`：**file**，指定归档文件名，后面必须紧跟文件名。

```bash
tar -czvf backup.tar.gz dir/          # 打包并 gzip 压缩目录
tar -xzvf backup.tar.gz               # 解压到当前目录
tar -xzvf backup.tar.gz -C /opt/app/  # 解压到指定目录
```

`.rar` 不是 `tar` 格式，要用 `unrar` 之类的工具解，别拿 `tar -xvf xxx.rar` 硬解。

## 软链接与硬链接

一个文件名不是文件本身，它只是目录里的一条记录：名字 → inode 号。inode（index node，索引节点）保存权限、属主、大小、时间戳和数据块位置，唯独不保存名字。硬链接和软链接改的正是这条记录的不同部分，所以它们在「能不能跨文件系统」「目标删了会怎样」上的表现完全相反。

### 硬链接

```bash
ln report.txt report.bak        # 建一个硬链接
ls -li report.txt report.bak    # 第一列是 inode，第三列是链接计数
```

两条目录项指向同一个 inode，inode 里的链接计数（link count）加一。两个名字完全平等，没有「原件」和「副本」之分：从任意一个名字编辑，另一个立刻看到；`chmod`、`chown` 改的也是同一份元数据。这也是 `ls -l` 看不出区别的原因：硬链接在目录里长得和普通文件一模一样。

限制有两条，都在文件系统层面：

- **不能跨文件系统**：inode 号只在单个文件系统内唯一，`ln /data/a.txt /home/b.txt` 会报 `Invalid cross-device link`。跨盘只能复制。
- **不能给目录建**：内核直接拒绝（`Operation not permitted`）。允许的话目录树会出现环，`fsck` 和 `find` 都判断不出哪里是尽头。目录下的 `.` 和 `..` 是内核自己维护的硬链接，普通用户建不了。

删除只是把计数减一：

```bash
rm report.txt        # 计数 2 -> 1，数据还在
rm report.bak        # 计数归零，且没有进程打开它，数据块才真正释放
```

反过来也成立：文件被 `rm` 之后如果还有进程握着它的 fd，空间不会释放。这就是「`df` 满了但 `du` 加起来对不上」的经典原因，排查办法见故障排查里的[磁盘](#磁盘)一节。

### 软链接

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

脚本里判断「链接能不能用」要用 `-e`（顺着链接去 stat 目标），判断「这个路径是不是链接」才用 `-L`。别靠 `ls` 的颜色：颜色来自 `LS_COLORS`，换机器、换终端或把输出重定向到文件，红色就没了。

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

同一段相对目标，链接放在哪个目录，解析结果就跟着变。跨目录建链接时用绝对路径最稳，或者让 shell 先算好：

```bash
ln -s "$(realpath ../config/app.yml)" conf.yml
```

另外两个容易踩的点：

- **目标已经是目录时，链接会建到目录里面**：`ln -s /data backup` 在 `backup` 是目录时得到 `backup/data`，不是覆盖 `backup`。要覆盖同名链接用 `-f`，但 `-f` 只删文件，遇到真目录照样往里建。
- **`chmod` 会顺着链接改到目标**：Linux 上 `chmod` 对软链接是解引用的，改链接本身的权限没有意义，访问权限由目标决定。

### 对比

| 维度 | 硬链接 | 软链接 |
|---|---|---|
| inode | 与源文件共用同一个 | 独立，内容是目标路径 |
| `ls -l` 首字符 | `-`，看起来就是普通文件 | `l` |
| 链接计数 | 每个名字各加一 | 不影响目标的计数 |
| 跨文件系统 | 不行 | 可以 |
| 指向目录 | 不行 | 可以 |
| 目标删除后 | 数据仍在，另一个名字照常读写 | 变成悬空链接，访问报错 |
| 源文件改名 / 移动 | 不受影响，仍指向同一个 inode | 断开，存的是旧路径 |
| 典型用途 | 同一份数据多个入口、增量备份（`rsync --link-dest`）、省空间 | 版本切换、把配置或数据目录指到别处、`/usr/bin` 下的命令 |

拷贝和备份时注意：`cp -a` 与 `rsync -a` 都会保留权限、属主和时间戳，软链接默认都原样复制（加 `-L` 才展开成目标内容），但硬链接只有 `cp -a` 会保留，`rsync` 要额外加 `-H`。

## 权限与用户

### 常用命令

| 命令 | 用途 | 示例 |
|---|---|---|
| `chmod` | 修改文件权限 | `chmod 755 script.sh` |
| `chown` | 更改文件所有者（和所属组） | `chown user:group file.txt` |
| `chgrp` | 更改文件所属组 | `chgrp dev file.txt` |
| `umask` | 设置新建文件的默认权限掩码 | `umask 022` |
| `whoami` | 显示当前用户名 | `whoami` |
| `id` | 显示当前用户 ID 和所属组 | `id`、`id -Gn` |
| `groups` | 查看某个用户属于哪些组 | `groups bob` |
| `sudo` | 以超级用户权限执行命令 | `sudo apt update` |
| `passwd` | 修改用户密码 | `passwd` |
| `adduser` / `useradd` | 添加用户 | `adduser newuser` |
| `usermod` / `deluser` | 修改 / 删除用户 | `usermod -aG sudo user`、`deluser user` |
| `stat` | 查看文件元数据 | `stat file`、`stat -c '%U %G %a %n' file` |
| `newgrp` | 临时切换当前 shell 的有效组 | `newgrp dev` |

### 权限位与 755

Linux 权限分三组：所有者（owner）、所属组（group）、其他人（others）。每组的数字由「读 = 4、写 = 2、执行 = 1」相加得到：

```text
7 = 4+2+1 = rwx
5 = 4+0+1 = r-x
4 = 4+0+0 = r--
```

所以 `755 = rwxr-xr-x`，三组依次是所有者 `rwx`、所属组 `r-x`、其他人 `r-x`。

常见取值：

- `755`：所有者可读 / 写 / 执行，组和其他人可读 / 可执行但不能改。
- `644`：所有者可读 / 写，组和其他人只读，普通文本、配置、图片等文件用这个。
- `600`：只有所有者可读 / 写，私钥、密码配置等敏感文件用这个。
- `777`：任何人都可读 / 写 / 执行，安全风险大，不建议使用。

为什么目录和可执行文件常用 `755`：

- 目录的 `r` 是能列出内容，`x` 是能进入和访问目录里的文件，`w` 是能在目录里创建 / 删除 / 重命名文件。目录设成 `644` 会因缺少 `x` 进不去；设成 `777` 则任何人都能删改里面的文件。`755` 让所有者能管理、其他人能进入读取但不能乱改。
- 脚本和程序需要 `x` 才能执行，`755` 让所有者可修改、其他人可执行但不能改。普通数据文件不需要执行位，给 `755` 反而多给了执行权限。

Linux 新建文件 / 目录的默认权限由 `umask` 决定，例如 `umask 022`：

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

### 文件所属组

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
- 如果父目录设置了 **setgid 位（SGID）**，新建文件 / 目录的所属组继承父目录的所属组，而不是创建者主组。共享目录常用这种做法：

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

### ls -l 输出解析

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

## 进程与作业

| 命令 | 用途 | 示例 | 记忆点 / 常用按键 |
|---|---|---|---|
| `ps` | 查看进程快照 | `ps aux`、`ps -ef` | process status；`aux` 看所有用户的所有进程 |
| `pstree` | 按父子关系看进程树 | `pstree -p` | 回答「是谁把它拉起来的」 |
| `top` | 实时进程监控 | `top` | 按 `P` 按 CPU 排序，`M` 按内存排序，`1` 展开每个核 |
| `htop` | 更直观的 `top` | `htop` | 需另装；支持鼠标、树状视图 |
| `kill` | 终止进程 | `kill 1234`、`kill -9 1234` | 默认发 `SIGTERM`（15），`-9` 是 `SIGKILL` |
| `killall` | 按名称终止进程 | `killall firefox` | 名字对得上的进程都会被终止 |
| `pkill` / `pgrep` | 按模式查找 / 终止进程 | `pgrep -af nginx`、`pkill -f pattern` | `-f` 匹配整条命令行，先 `pgrep` 看一眼再杀 |
| `nice` / `renice` | 设置进程优先级 | `nice -n 10 ./run.sh` | nice 值越大优先级越低 |
| `jobs` | 查看当前 shell 的作业 | `jobs` | 只显示当前终端会话里的后台任务 |
| `bg` / `fg` | 后台 / 前台任务切换 | `fg %1` | `%1` 是作业号，不是 PID |
| `pidstat` | 按进程持续采样 | `pidstat -u 1`、`pidstat -r 1` | 适合看趋势、留证据 |

前台 / 后台的基本操作：

```bash
./long_task.sh &     # 直接在后台启动
# 前台运行时按 Ctrl+Z 挂起，再输入 bg 让它在后台继续
jobs                 # 查看作业号
fg %1                # 把 1 号作业调回前台
kill %1              # 按作业号终止
```

**先 `TERM`，等几秒，还在再 `KILL`。** `kill` 默认发 `SIGTERM`（15），进程可以捕获它做清理（关连接、落盘、删临时文件）；`kill -9` 发 `SIGKILL`，由内核直接摘掉进程，缓冲区日志会丢、临时文件会留下。只有确实不响应 `SIGTERM` 的进程才用 `-9`。僵尸进程（`Z` 状态）已经死了，`kill` 无效，要处理它的父进程；D 状态进程卡在内核 IO 里，`SIGKILL` 也要等那次 IO 返回才生效。

## 网络与端口

### 常用网络命令

| 命令 | 用途 | 英文全称 | 示例 |
|---|---|---|---|
| `ping` | 测试网络连通性 | Packet InterNet Groper | `ping google.com` |
| `curl` / `wget` | 下载网络资源 | curl: Client URL / wget: Web Get | `curl https://example.com` |
| `ip` / `ifconfig` | 查看 / 配置网络接口 | ip: iproute2 工具集名 / ifconfig: interface configuration | `ip a` |
| `ss` / `netstat` | 查看网络连接 | ss: socket statistics / netstat: network statistics | `ss -tuln` |
| `traceroute` | 路由追踪 | Trace Route | `traceroute google.com` |
| `nslookup` / `dig` | DNS 查询 | nslookup: name server lookup / dig: domain information groper | `nslookup baidu.com` |
| `telnet` / `nc` | 测试端口连接 | telnet: Teletype Network / nc: netcat | `nc -zv 127.0.0.1 80` |

`ifconfig`、`netstat` 属于旧的 net-tools，新系统默认可能没装，优先用 `ip` 和 `ss`。

### 查看端口占用

在 Linux 中可以使用多种方法来查看端口是否被占用：

- **`ss`**：`ss -tulnp` 看所有监听端口，或 `ss -tulnp | grep :<端口号>` 查单个端口；`-t` TCP、`-u` UDP、`-l` listening、`-n` 数字端口、`-p` 显示进程（看别人进程要 root）。
- **`netstat`**：`netstat -tuln | grep :<端口号>`，老系统或没装 `iproute2` 时用。
- **`lsof`**：`lsof -i :<端口号>` 查看端口占用；还要看用户、fd、打开的文件时更直观。
- **`netcat`**：`nc -zv 127.0.0.1 <端口号>` 探测端口是否开放。
- **`fuser`**：`fuser <端口号>/tcp` 显示占用该端口的进程。

查到了端口占用后怎么确认进程、怎么断开、连接状态怎么读，见故障排查里的[端口与连接](#端口与连接)。

## 磁盘与文件系统

| 命令 | 用途 | 英文全称 | 示例 |
|---|---|---|---|
| `df` | 查看文件系统磁盘空间 | disk free | `df -h`、`df -i` |
| `du` | 查看目录 / 文件大小 | disk usage | `du -sh /var/log` |
| `mount` / `umount` | 挂载 / 卸载设备 | mount / unmount | `mount /dev/sdb1 /mnt` |
| `lsblk` | 查看磁盘分区结构 | list block devices | `lsblk` |
| `blkid` | 查看设备 UUID 等信息 | block id | `blkid` |
| `fdisk` / `parted` | 分区工具 | fdisk: fixed disk / parted: partition editor | `fdisk /dev/sda` |
| `mkfs` | 格式化文件系统 | make file system | `mkfs.ext4 /dev/sdb1` |
| `fsck` | 检查并修复文件系统 | file system check | `fsck /dev/sda1` |

- `df -h` 看容量，`df -i` 看 inode；`du -sh *` 看当前目录下各文件 / 目录占用；`sort -h` 排序人类可读单位。
- 磁盘满时先分清是容量还是 inode，再看是不是「删了文件但进程还开着 fd」（`lsof +L1`）、IO 是否饱和（`iostat -x 1`）。完整排查步骤见故障排查里的[磁盘](#磁盘)一节。
- 重新分区、格式化会丢数据，操作前先确认设备名（`lsblk`），`mkfs` 只对空分区或确认不再要数据的分区用。

## 软件包、服务与日志

### APT（Ubuntu / Debian）

| 命令 | 用途 | 示例 |
|---|---|---|
| `apt update` | 刷新软件源索引（不升级软件） | `sudo apt update` |
| `apt upgrade` | 升级已安装的软件包 | `sudo apt upgrade` |
| `apt install` | 安装软件 | `sudo apt install vim` |
| `apt remove` | 删除软件（保留配置） | `sudo apt remove nginx` |
| `apt autoremove` | 清掉不再需要的依赖 | `sudo apt autoremove` |
| `apt search` | 搜索软件包 | `apt search nginx` |
| `dpkg -i` | 安装本地 `.deb` 包 | `sudo dpkg -i pkg.deb` |
| `apt --fix-broken install` | 补装缺失依赖、修复冲突 | `sudo apt --fix-broken install` |

装本地 `.deb` 的标准流程是 `sudo dpkg -i pkg.deb`，如果报缺依赖，再跑 `sudo apt --fix-broken install` 把缺的依赖补上。换软件源见 [Ubuntu 环境与虚拟机配置的换源一节](./Ubuntu环境与虚拟机配置.md#换源)。

### YUM（CentOS / Fedora）

yum（Yellow dog Updater, Modified）是一个在 Fedora、RedHat 以及 SUSE 中的 Shell 前端软件包管理器。它基于 RPM 包管理，能从指定服务器自动下载 RPM 包并安装，自动处理依赖关系，一次装完所有依赖，无需逐个下载安装。

| 场景 | 命令 |
|---|---|
| 列出可更新的软件清单 | `yum check-update` |
| 更新所有软件 | `yum update` |
| 安装指定软件 | `yum install <package_name>` |
| 只更新指定软件 | `yum update <package_name>` |
| 列出已安装 / 可安装软件 | `yum list` |
| 删除软件包 | `yum remove <package_name>` |
| 按关键字搜索软件包 | `yum search <keyword>` |
| 清除缓存 | `yum clean packages`（包）、`yum clean headers`（headers）、`yum clean oldheaders`（旧 headers）、`yum clean all`（全部） |

### systemd 服务与日志

```bash
systemctl status nginx          # 看服务状态
sudo systemctl start nginx      # 启动
sudo systemctl stop nginx       # 停止
sudo systemctl restart nginx    # 重启
sudo systemctl enable nginx     # 设为开机自启（disable 取消）
sudo systemctl reload nginx     # 重新加载配置，不断进程

journalctl -u nginx -f                     # 持续追踪某个服务日志
journalctl -u nginx --since "10 min ago"   # 看最近 10 分钟
journalctl -p err -b                       # 只看本次启动的 error 及以上
```

- `systemctl enable` 只设置开机自启，不立即启动；`enable --now` 才是「设置并立刻启动」。
- `journalctl -u` 比日志文件多出启动、停止、退出码等元信息；日志排查看故障排查里的[日志](#日志)。

## 环境变量与 Shell 配置

### 终端快捷键

| 快捷键 | 作用 |
|---|---|
| `Ctrl+Alt+T` | 在 Ubuntu 桌面打开终端 |
| `Ctrl+C` | 中断当前前台进程 |
| `Ctrl+D` | 输入结束 / 退出当前 shell（空行时） |
| `Tab` | 自动补全命令、路径（按两次列出候选） |
| `Ctrl+L` | 清屏（等价于 `clear`） |
| `Ctrl+R` | 反向搜索历史命令 |
| `Ctrl+A` / `Ctrl+E` | 移到命令行行首 / 行尾 |
| `Ctrl+U` / `Ctrl+K` | 删掉光标前 / 后到行首尾的内容 |

在桌面文件管理器里 `Ctrl+H` 显示隐藏文件；终端里它不是这个含义。

### 环境变量与配置文件

| 操作 | 写法 | 说明 |
|---|---|---|
| 查看单个变量 | `echo $PATH` | 变量引用要加 `$` |
| 打印所有环境变量 | `printenv` | `printenv PATH` 只看一个 |
| 临时设置（当前 shell） | `export NAME=value` | 只影响当前 shell 和它启动的子进程 |
| 永久生效 | 写进 `~/.bashrc` 后 `source ~/.bashrc` | 或新开终端；系统级变量放 `/etc/environment` 或 `/etc/profile` |
| 查命令来自哪 | `which python3`、`command -v python3` | 按 `PATH` 顺序找可执行文件 |
| 看命令用法 | `man ls`、`ls --help` | 忘了参数先查这里 |

```bash
vim ~/.bashrc          # 编辑当前用户的 shell 配置
source ~/.bashrc       # 让刚改的配置在当前终端立即生效
printenv               # 打印所有环境变量
echo $HOME             # ~ 就是 $HOME 指向的主目录
```

`PATH` 是一串用冒号分隔的目录，命令找不到时先看它是不是在 `PATH` 里、有没有执行权限。

## 常用软件

### Vim

Vim 是一款强大的文本编辑器，最常用的是下面几组：

**启动与退出**

- 启动：`vim filename`，文件不存在会新建，存在则打开。
- `:q`：未修改时直接退出。
- `:q!`：修改了但不保存、强制退出。
- `:wq`：保存并退出。
- `ZZ`：`:wq` 的快捷键，命令模式下连按两次 `Shift + Z`。

**模式切换**

- 命令模式下按 `i` 在当前光标前插入；`I` 在行首插入；`a` 在光标后插入；`A` 在行尾插入；`o` 在下方新开一行插入；`O` 在上方新开一行插入。
- `Esc`、`Ctrl+[` 或 `Ctrl+C` 都能从插入模式回到命令模式。

**光标移动**

- 基本移动：`h` 左、`j` 下、`k` 上、`l` 右。
- 单词间：`w` 下一个单词开头，`b` 上一个单词开头，`e` 当前 / 下一个单词结尾。
- 行内：`0` 行首，`$` 行尾。
- 文件内：`gg` 第一行，`G` 最后一行，`数字 + G` 跳到指定行。

**文本编辑**

- 删除：`dd` 删除当前行，`dw` 删到当前单词结尾，`x` 删除光标处字符。
- 复制粘贴：`yy` 复制当前行，`p` 粘贴到光标后，`P` 粘贴到光标前。
- 撤销重做：`u` 撤销，`Ctrl+r` 重做。

**搜索与替换**

- `/pattern` 向前搜索，`?pattern` 向后搜索；`n` 下一个匹配，`N` 上一个匹配。
- `:%s/old/new/g` 在整个文件里替换所有 `old`；`:s/old/new/g` 只替换当前行。

![vi / vim 快捷键速查表](https://hanphone.top/gh/HanphoneJan/public-pictures/linux/vi-vim快捷键速查.gif)

在 Windows 上用 VS Code Remote 连虚拟机编辑也可以，安装方法见 [Ubuntu 环境与虚拟机配置的 VSCode 一节](./Ubuntu环境与虚拟机配置.md#vscode)。

### Git

**与 GitHub 连接**

```bash
ssh -vT git@github.com        # 测试 SSH 到 GitHub 是否通，-v 看详细过程
sudo vim /etc/hosts           # 域名解析异常时添加或修改对应 IP
```

**代码管理**

```bash
git clone <url>                    # 从远程库克隆到当前目录
git init                           # 在当前目录初始化新仓库
git remote add origin <url>        # 关联远程仓库（移除用 git remote remove origin）
git add .                          # 把改动加入暂存区
git commit -m "message"            # 提交到本地仓库
git push                           # 推送到远程
git pull                           # 拉取远程更新并合并
git status                         # 看当前改了哪些文件
git log --oneline                  # 看提交历史
```

Git 详细用法见仓库里的 [Git 版本控制](./Git版本控制.md) 和 [Shell 知识笔记](./Shell知识笔记.md)。

**`Failed to connect to github.com port 443: 拒绝连接（Connection refused）`**

```bash
sudo apt update
sudo apt install openssh-server
```

### OpenSSH

一般 Linux 发行版中已经预装。远程登录、传文件、配密钥都在这里。

#### 远程登录（`ssh`）

基本格式：`ssh [选项] [用户名@]服务器地址`。

```bash
ssh root@192.168.1.100              # 密码登录，root 为用户名，192.168.1.100 为服务器 IP
ssh -p 2222 user@example.com        # 服务器 SSH 端口不是默认 22 时用 -p 指定
ssh user@example.com ls -la /home/user   # 在 ssh 后直接附加命令，执行后即退出
```

首次连接会提示验证主机指纹，输入 `yes` 确认即可。

#### 文件传输

**`scp`（复制文件）**：用法类似 `cp`。

```bash
# 将本地文件复制到远程服务器
scp /path/to/local/file user@example.com:/path/to/remote/

# 从远程服务器复制文件到本地
scp user@example.com:/path/to/remote/file /path/to/local/
```

**`sftp`（交互式文件传输）**：建立类似 FTP 的会话，进行文件管理。

```bash
sftp user@example.com
```

#### 配置密钥认证

相比密码，密钥认证更安全、更方便。

1. 在**本地**终端生成密钥对：

```bash
ssh-keygen -t ed25519
```

- `-t ed25519` 指定密钥类型，是目前推荐的安全算法。如设备不支持，可用 `ssh-keygen -t rsa -b 4096`。
- 按提示选择保存路径（默认 `~/.ssh/id_ed25519`）和设置密码短语（可选但建议设置，增加私钥安全性）。

2. 把公钥（`.pub` 文件）内容复制到远程服务器的 `~/.ssh/authorized_keys`：

```bash
ssh-copy-id user@example.com
ssh-copy-id -p 2222 user@example.com   # 服务器端口不是 22 时
```

#### 预设配置

创建或编辑本地 `~/.ssh/config` 文件，可为不同服务器预设连接参数，简化命令。

```text
Host myserver
    HostName 192.168.1.100  # 服务器 IP 或域名
    User myusername         # 登录用户名
    Port 2222               # SSH 端口
    IdentityFile ~/.ssh/id_ed25519 # 指定私钥文件
```

配置后，只需执行 `ssh myserver` 即可。

### telnet

`telnet` 是一个历史悠久的命令行工具，主要用于远程登录或测试网络服务的端口连通性。

需要特别留意：**`telnet` 在传输数据（包括密码）时是明文，没有任何加密，非常不安全**。绝对不要在生产环境或涉及敏感信息的场景中使用。它的价值更多在于网络排障，并且正被更安全的 `ssh` 所取代。

#### 安装 Telnet 客户端

大多数系统不会默认安装，需要手动启用。

| 操作系统 | 安装方法 |
|---|---|
| Windows | 打开“控制面板” -> “程序” -> “启用或关闭 Windows 功能” -> 勾选“Telnet 客户端” -> 确定 |
| Linux (Debian/Ubuntu) | `sudo apt-get install telnet` |
| Linux (CentOS/RHEL) | `sudo yum install telnet` |
| macOS | 执行命令（需先安装 Homebrew）：`brew install telnet` |

#### 连接到服务器

格式：

```bash
telnet [主机名或IP地址] [端口号]
```

测试 `192.168.1.100` 的 `80` 端口是否开放：

```bash
telnet 192.168.1.100 80
```

目标是默认的 Telnet 端口 `23` 时可以省略端口号：

```bash
telnet example.com
```

连接成功后进入远程系统的命令行界面；连接到 HTTP 服务后，可以手动发送一个简单请求测试：

```http
GET / HTTP/1.1
Host: example.com
```

输入完 `Host` 行后需要**按两次回车**发送请求。

常用选项：

- `-l <用户名>`：指定登录用户名，如 `telnet -l myusername example.com`。
- `-d`：开启调试模式，显示详细连接过程，用于排障，如 `telnet -d example.com 80`。

#### 退出 Telnet 会话

退出 `telnet` 需要两步：

1. 按 `Ctrl + ]` 脱离当前远程会话，回到 `telnet` 自己的命令提示符（`telnet>`）。这一步不会关闭连接，只是进入 `telnet` 命令模式。
2. 在 `telnet>` 后输入 `quit` 或 `close` 并回车，完全退出。

```text
telnet> quit
```

在 `telnet` 命令模式下还可以使用 `open`（连接新主机）、`status`（查看会话状态）等命令。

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

基础的「谁占着这个端口」在[查看端口占用](#查看端口占用)里列过（`netstat`、`lsof`、`ss`、`nc`、`fuser`），这里补的是连接状态和延迟分段：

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

## 附录

### 命令英文全称

先记住英文，再记缩写。

| 命令 | 英文全称 | 一句话记忆 |
|---|---|---|
| `ls` | list | 列出 |
| `cd` | change directory | 换目录 |
| `pwd` | print working directory | 打印当前目录 |
| `mkdir` / `rmdir` | make / remove directory | 建 / 删目录 |
| `rm` | remove | 删除 |
| `cp` / `mv` | copy / move | 复制 / 移动 |
| `ln` | link | 链接 |
| `cat` | concatenate | 连接并输出文件内容 |
| `grep` | global search for regular expression and print | 全文找匹配行并打印 |
| `wc` | word count | 数行、词、字节 |
| `chmod` / `chown` / `chgrp` | change mode / owner / group | 改权限 / 所有者 / 所属组 |
| `umask` | user file-creation mode mask | 新建文件的权限掩码 |
| `ps` | process status | 进程状态 |
| `top` | table of processes | 进程表 |
| `kill` / `pkill` | kill / process kill | 杀进程 |
| `jobs` / `bg` / `fg` | jobs / background / foreground | 作业 / 后台 / 前台 |
| `df` / `du` | disk free / disk usage | 文件系统剩余 / 目录占用 |
| `lsblk` | list block devices | 列块设备 |
| `blkid` | block id | 看设备 UUID |
| `fdisk` | fixed disk | 磁盘分区 |
| `mkfs` / `fsck` | make file system / file system check | 格式化 / 检查文件系统 |
| `mount` / `umount` | mount / unmount | 挂载 / 卸载 |
| `tar` | tape archive | 打包归档 |
| `apt` | advanced package tool | 高级包工具 |
| `dpkg` | Debian package | Debian 包管理 |
| `yum` | Yellow dog Updater, Modified | RPM 系包管理 |
| `systemctl` / `journalctl` | system control / journal control | 管服务 / 看日志 |
| `ip` | iproute2 | 网络接口与路由 |
| `ifconfig` | interface configuration | 旧版接口配置 |
| `ss` / `netstat` | socket statistics / network statistics | 套接字 / 网络统计 |
| `ping` | Packet InterNet Groper | 测连通 |
| `traceroute` | trace route | 看路由 |
| `nslookup` / `dig` | name server lookup / domain information groper | 查 DNS |
| `nc` | netcat | 端口探测、网络调试 |
| `curl` / `wget` | Client URL / Web Get | 发请求 / 下载文件 |
| `ssh` / `scp` / `sftp` | secure shell / secure copy / SSH File Transfer Protocol | 远程登录 / 复制 / 传文件 |
| `telnet` | Teletype Network | 明文远程登录、端口测试 |
| `lsof` | list open files | 看谁打开了文件 |
| `vmstat` / `iostat` / `pidstat` | virtual memory statistics / IO statistics / process ID statistics | 内核 / IO / 进程采样 |
| `mtr` | My traceroute | ping + traceroute |
| `tcpdump` | TCP dump | 抓包 |

### 易混命令对比

| 容易混 | 区别 |
|---|---|
| `apt update` / `apt upgrade` | `update` 只刷新软件源索引；`upgrade` 才真正升级已安装的软件 |
| `rm` / `rm -r` / `rm -rf` | 删文件 / 递归删目录 / 强制静默、跳过确认，删了不可恢复 |
| `>` / `>>` | `>` 覆盖目标文件；`>>` 追加到末尾 |
| `cp` / `mv` | `cp` 复制后原文件还在；`mv` 移动或重命名，原名字消失 |
| `ln` / `ln -s` | `ln` 建硬链接，共用一个 inode；`ln -s` 建软链接，存的是路径 |
| `chmod` / `chown` / `chgrp` | 改权限 / 改所有者 / 改所属组 |
| `df` / `du` | 按文件系统统计整体空间 / 按目录逐层统计当前文件占用 |
| `free` 列 / `available` 列 | `free` 是完全没用的内存；`available` 才是还能交给新进程的量（含可回收缓存） |
| `tail -f` / `tail -F` | `-f` 跟着旧 inode；`-F` 文件被轮转后会重新打开，追日志用 `-F` |
| `kill -15` / `kill -9` | `SIGTERM` 让进程体面退出、可捕获清理；`SIGKILL` 内核强杀，不给机会 |
| `ip` / `ifconfig`；`ss` / `netstat` | 新工具 / 旧工具，新系统优先用 `ip`、`ss` |
| `curl` / `wget` | `curl` 默认输出到屏幕、协议多、适合调试 API；`wget` 默认保存成文件、支持递归下载 |
| `find` / `grep` | `find` 按属性找文件；`grep` 在文件内容里找匹配行（递归目录加 `-r`） |
| `tar -c` / `tar -x` | `-c` 打包（create）；`-x` 解压（extract） |
| `ps` / `top` | `ps` 是某一刻的快照；`top` 持续刷新、可排序 |

### 易错点清单

- `rm -rf` 没有回收站，执行前先看清当前目录和变量值，不要在不确定的路径上拼通配符。
- `>` 重定向由当前 shell 负责打开文件，`sudo cmd > /root/out` 仍可能没权限；写无权目录用 `cmd | sudo tee /root/out`。
- 通配符 `*` 不包含隐藏文件；删目录要加 `-r`。
- 目录的 `r` 只是能列名字，`x` 才是能进入和访问文件；目录权限给 `644` 会进不去。
- 相对路径的软链接按**链接所在目录**解析，不是按你执行 `ln -s` 时所在的目录；跨目录建链接用绝对路径或 `realpath`。
- `chmod` 对软链接会顺着改到目标文件。
- 改完 `~/.bashrc` 要 `source ~/.bashrc` 或新开终端才生效。
- 找不存在的命令先查 `PATH` 和是否安装，用 `command -v`、`which`。
- `kill` 默认是 `SIGTERM`；先 TERM 等几秒，确实不退出再用 `-9`。
- `Ctrl+C` 是中断当前前台进程，不是关闭终端；关终端用 `exit` 或 `Ctrl+D`。
- 改系统配置文件前先备份（`cp x x.bak`），尤其是 `sources.list`、`fstab`、`ssh/config`。

### 自测清单

先遮住答案自己回忆，再点开核对；能写出一种最常用写法即可。

::: quiz 1. 看当前路径，并列出目录下所有文件（含隐藏文件、显示人类可读大小）
`pwd`；`ls -lah`
:::

::: quiz 2. 递归创建多级目录 `a/b/c`，目录已存在也不报错
`mkdir -p a/b/c`
:::

::: quiz 3. 复制整个目录到另一个目录，命名并移动、删除目录分别用什么
`cp -r dir1/ dir2/`；`mv old new`；`rm -r dir/`
:::

::: quiz 4. 看日志最后 20 行并持续追踪，日志会被 logrotate 轮转时用哪个参数
`tail -n 20 app.log`，持续追踪用 `tail -F app.log`（`-f` 跨不了轮转）
:::

::: quiz 5. 在 `/etc` 下按名字找所有 `.conf` 文件，并忽略权限不足的报错
`find /etc -name "*.conf" 2>/dev/null`
:::

::: quiz 6. 在当前目录及子目录的所有文件里搜 `timeout`，忽略大小写并显示行号
`grep -rni "timeout" .`
:::

::: quiz 7. 把 `dir/` 打包成 gzip 压缩的 `backup.tar.gz`，并解压到 `/opt/app/`
`tar -czvf backup.tar.gz dir/`；`tar -xzvf backup.tar.gz -C /opt/app/`
:::

::: quiz 8. `tar -xzvf` 四个字母分别代表什么
`-x` extract 解压，`-z` gzip，`-v` verbose，`-f` file 指定文件名
:::

::: quiz 9. 给脚本加可执行权限，让所有用户可读、只有所有者可改
`chmod 755 script.sh`
:::

::: quiz 10. 只有自己可读写的私钥/密码文件用哪个权限数字
`chmod 600 file`
:::

::: quiz 11. 把文件所有者和所属组一起改成 `alice:dev`
`chown alice:dev file`（只改组用 `chgrp dev file` 或 `chown :dev file`）
:::

::: quiz 12. 硬链接和软链接最关键的两点区别
硬链接和源文件共用一个 inode，不能跨文件系统、不能指向目录，目标删了数据还在；软链接是独立 inode、存的是目标路径，可跨文件系统，目标删了会悬空
:::

::: quiz 13. 找出当前目录下所有悬空的软链接
`find . -xtype l`
:::

::: quiz 14. 查正在运行的 python 进程；看某个进程的线程和 CPU 占用
`ps aux | grep python`（或 `pgrep -af python`）；`top -Hp <pid>`
:::

::: quiz 15. 结束进程时为什么先 `kill -15`，什么时候才用 `kill -9`
`-15` 是 `SIGTERM`，进程能捕获并清理；只有不响应 `SIGTERM` 的进程才用 `-9`（`SIGKILL`）强杀，强杀会丢缓冲日志、留下临时文件
:::

::: quiz 16. 查 8080 端口被哪个进程监听，并看它属于哪个用户
`ss -tulnp | grep :8080`（或 `lsof -i :8080`）
:::

::: quiz 17. 测试到某主机的网络延迟和丢包；看路由每一跳丢在哪里
`ping -c 10 <host>`；`mtr -rw <host>`
:::

::: quiz 18. 看磁盘容量、inode 使用率，以及当前目录下各目录占用并排序
`df -h`、`df -i`；`du -sh * | sort -h`
:::

::: quiz 19. `df` 显示磁盘满了，但 `du` 加起来对不上，怎么查
`lsof +L1` 找已被删除但仍被进程打开的文件；让进程重开日志或 `truncate` 那个文件
:::

::: quiz 20. `free` 还有多少可用内存该看哪一列，为什么
看第二行的 `available`；`free` 列只是完全未用的内存，`buff/cache` 做文件缓存可回收
:::

::: quiz 21. `apt update` 和 `apt upgrade` 有什么区别；装本地 `.deb` 缺依赖怎么办
`update` 只刷新软件源索引，`upgrade` 才升级软件包；`sudo dpkg -i pkg.deb` 后缺依赖跑 `sudo apt --fix-broken install`
:::

::: quiz 22. 重启并设为开机自启一个 systemd 服务，看它最近 10 分钟的日志
`sudo systemctl restart nginx`、`sudo systemctl enable nginx`；`journalctl -u nginx --since "10 min ago"`
:::

::: quiz 23. 生成 ed25519 SSH 密钥，并把公钥装到远程服务器
`ssh-keygen -t ed25519`；`ssh-copy-id user@example.com`
:::

::: quiz 24. 用 `~/.bashrc` 加的环境变量为什么当前终端不生效，怎么让它生效
配置文件只在 shell 启动时读取；执行 `source ~/.bashrc` 或新开终端
:::

::: quiz 25. 改文件权限后，为什么 `ls -l` 仍然显示别人能读？权限判断按什么顺序
所有者、所属组、其他人依次匹配，匹配即止不叠加；先看进程用户是不是所有者，再看组，最后看其他人
:::

::: quiz 26. `git init` 后把本地仓库关联到远程并第一次推送，常用哪几条命令
`git init`、`git remote add origin <url>`、`git add .`、`git commit -m "message"`、`git push`
:::

::: quiz 27. 执行 `sudo echo x > /root/out` 仍报权限不足，为什么，怎么改
`>` 由当前 shell 先打开目标文件，提权只作用于前面的命令；改用 `echo x | sudo tee /root/out`
:::

::: quiz 28. 切换到主目录、上一次目录、上一级目录分别怎么写
`cd`（或 `cd ~`）；`cd -`；`cd ..`
:::

::: quiz 29. 终端里中断当前进程、退出 `less`、不保存退出 Vim 各按什么
`Ctrl+C`；`q`；`:q!`
:::

::: quiz 30. 判断一个软链接指向的目标是否还存在，脚本里用 `-e` 还是 `-L`
用 `test -e link`（顺着链接 stat 目标）；`test -L link` 只判断路径本身是不是软链接
:::
