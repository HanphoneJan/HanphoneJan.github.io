---
star: 2
---
# Git

Git是重要的版本控制和资源管理工具，是团队协作开发的重要工具，我个人用来同步文档和个人项目也很好用，可以当作一个云盘。

## Git版本管理模式

![Git推送.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/learn/git%E6%8E%A8%E9%80%81%E6%9C%BA%E5%88%B6.webp)

Git使用过程中一般会涉及到**工作区、暂存区、本地仓库、远程仓库四个部分**。远程仓库一般位于云端（服务器），比如Github、Gitee、阿里云等都可以是Git的远程仓库。各个部分之间的操作正如上图所示，常用的就是add、commit、push、fetch、pull。

## 仓库结构

Git管理下的代码仓库实际上由以下三个部分组成。

- 工作目录 （ working directory ）：操作系统上的文件，所有代码开发编辑都在这上面完成。
- 索引（ index or staging area ）：可以理解为一个暂存区域，这里面的代码会在下一次 commit 被提交到 Git 仓库。
- Git 仓库（ git repository ）：由 Git object 记录着每一次提交的快照，以及链式结构记录的提交变更历史。
  git本身的管理文件在仓库中.git隐藏文件夹中，删除该文件则代表删除了git仓库。
  ![git结构.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/learn/git%E7%BB%93%E6%9E%84.webp)

### 增量存储

Git 采用**内容哈希存储**和**差异计算**相结合的方式：

1. **对象存储**：所有文件内容（blob）、目录结构（tree）和提交记录（commit）都通过 SHA-1 哈希值唯一标识
2. **增量存储**：
   - 首次提交时存储完整文件内容
   - 修改后仅存储文件差异（delta），通过引用原始版本和差异生成新版本
3. **自动去重**：相同内容的文件只存储一次，节省空间

## Commit原理

一般运行 `git commit -m 'message'`提交本地仓库修改推送到远程仓库，原理如下。

1. Git 首先根据当前的索引生产一个tree object，充当新提交的一个快照。
2. 创建一个新的commit object，将这次 commit 的信息储存起来，并且 parent 指向上一个 commit，组成一条链记录变更历史。
3. 将 master 分支的指针移到新的 commit 结点。
   commit中的message是很重要的，用于告知仓库协作者新推送的文件有何变动。

## .gitignore

.gitignore 文件是一个纯文本文件，包含了项目中所有指定的文件和文件夹的列表，这些文件和文件夹是 Git 应该忽略和不追踪的。

#### 文件的状态

在任何当前工作的 Git 仓库中，每个文件都有三种状态：
1、追踪的（tracked）- 这些是 Git 所知道的所有文件或目录。这些是新添加（用 git add 添加）和提交（用 git commit 提交）到主仓库的文件和目录。
2、未被追踪的（untracked） - 这些是在工作目录中创建的，但还没有被暂存（或用 git add 命令添加）的任何新文件或目录。
3、被忽略的（ignored） - 这些是 Git 知道的要全部排除、忽略或在 Git 仓库中不需要注意的所有文件或目录。本质上，这是一种告诉 Git 哪些未被追踪的文件应该保持不被追踪并且永远不会被提交的方法。
所有被忽略的文件都会被保存在一个 .gitignore 文件中。

#### 在 .gitignore 文件中应包括什么

添加到 .gitignore 文件中的文件类型是任何不需要被提交的文件。
其中一些可能包括：

1. 操作系统文件。每个操作系统（如 macOS、Windows 和 Linux）都会生成系统特定的隐藏文件，其他开发者不需要使用这些文件，因为他们的系统也会生成这些文件。例如，在 macOS 上，Finder 会生成一个 .DS_Store 文件，其中包括用户对文件夹的外观和显示的偏好，如图标的大小和位置。
2. 由代码编辑器和 IDE（IDE 代表集成开发环境）等应用程序生成的配置文件。
3. 从项目中使用的编程语言或框架自动生成的文件，以及编译后的代码特定文件，如 .o 文件。
4. 由软件包管理器生成的文件夹，如 npm 的 node_modules 文件夹。
5. 包含敏感数据和个人信息的文件，如 .env 文件（.env 文件含有需要保持安全和隐私的 API 密钥）。
6. 运行时文件，如 .log 文件。它们提供关于操作系统的使用活动和错误的信息，以及在操作系统中发生的事件的历史

#### .gitignore语法

```gitignore
# 注释（以#开头，不生效）
# 忽略指定文件
file.txt               # 忽略根目录下的file.txt
/path/to/file.txt      # 精确忽略指定路径的文件

# 忽略指定目录
dir/                   # 忽略根目录下的dir目录（末尾/表示目录）
/path/to/dir/          # 精确忽略指定路径的目录

# 通配符匹配
*.log                  # 忽略所有.log后缀的文件

# 匹配多级目录
**/node_modules/       # 忽略所有目录下的node_modules（包括子目录）
src/**/*.js            # 忽略src目录及其子目录下的所有.js文件

# 否定规则（不忽略指定内容）
!src/main.js           # 不忽略src/main.js（即使已用src/**/*.js忽略）
```

## 日常使用

### GithubDesktop

一般我用Github作为Git的远程仓库，经常连不上，建议挂梯子，是成功率最高的方法，其他的方法诸如使用瓦特加速器、手动添加IP解析等等，都不够稳定。
这里推荐是使用GithubDesktop，图形化界面做的是真好，比Git GUI好多了，功能很方便，界面很好看，而且连上Github的成功率在我的使用体验中明显高于直接用终端（原因未知），非常推荐使用。

### 常用命令

可以在系统终端或者Git Bash中输入命令操作Git仓库。

```bash


# 查看工作区和暂存区状态（显示修改、新增、删除的文件）
git status

# 将指定文件添加到暂存区（. 表示所有修改文件）
git add .           # 添加所有修改

# 关联远程仓库
git remote add origin xxx/xxx.git # 不需要引号

# 提交暂存区内容到本地仓库（-m 后跟提交说明
# 直接使用git commit比较麻烦，一般用以下这条
git commit -m "feat: 新增用户登录功能"

# 拉取远程仓库最新代码并合并到当前分支（同步远程更新）
git pull

# 将本地提交推送到远程仓库（首次推送新分支需加 -u 关联）
git push
git push --set-upstream origin master # 追踪分支关系
git push --force #强制推送

# 查看本地所有分支（当前分支前有 * 标记）
git branch
# 查看远程分支
git branch -r
git branch -M main  # 修改当前分支名为main

# 切换到指定分支（Git 2.23+ 推荐用 switch，更直观）
git switch <分支名>  # 例如: git switch main
# 旧版本用法
git checkout <分支名>

# 将指定分支合并到当前分支（快进、--no-ff、rebase 的区别见「分支与撤销」）
git merge <分支名>  # 例如: git merge feature/payment

# 查看提交历史记录（--oneline 简化输出，--graph 显示分支图）
git log

git rm -r --cached .idea

# 全局设置
git config --list
git config --global user.name "<username>"
git config --global user.email "<email>"
git config --global credential.helper 'cache --timeout=0'  # 设置凭据缓存时间（单位：秒，0 表示永不过期，3600 表示 1 小时）

# 目前 GitHub、GitLab 等平台已禁用密码直接登录，需要使用 个人访问令牌（Personal Access Token，PAT）
```

#### 忽略文件
```bash
git ls-files .claude/ | ForEach-Object { git update-index --skip-worktree $_ }
```

#### 清除已经提交中的敏感文件

**核心原理就是删除相关文件的历史，然后强制推送。如果需要删除的过多，可以重新初始化然后强制推送。**

1. 删除本地 `.env` 文件并提交更改到本地
2. 在项目根目录的 `.gitignore` 文件中添加 `.env`，防止未来该文件被再次跟踪。
3. 从 git 历史记录中清除 `.env` 文件
   若远程仓库已存在包含 `.env` 的提交，需彻底从历史中移除（使用 `git filter-branch`）：

```bash
git filter-branch --force \
  --index-filter "git rm --cached --ignore-unmatch .env" \
  --prune-empty \          # 删除因移除文件而空的提交
  --tag-name-filter cat \  # 保留标签名不变
  -- --all                 # 作用于所有分支
# 是一行命令
git filter-branch --force --index-filter "git rm --cached --ignore-unmatch .env" --prune-empty --tag-name-filter cat -- --all
```

4. 推送更改到远程仓库
   强制推送改写后的历史到远程（**注意：此操作会重写远程历史**）

```bash
git push origin --force --all
```

5. 通知团队成员
   历史强制重写会影响所有克隆仓库的开发者，需通知团队成员重新克隆仓库或重置到新历史记录。

### 删除所有历史

以main分支为例子，过程为：创建孤儿分支→添加文件→提交→删除原分支→重命名→强制推送

```bash
git checkout --orphan temp_branch && git add -A && git commit -m "Initial commit" && git branch -D main && git branch -m main && git push -f origin main
```

其他人同步

```bash
git reset --hard origin/main
```

### 添加远程仓库

要将本地代码库连接到远程仓库，可以使用以下 git 命令：
首先，将本地代码库初始化为 Git 仓库（如果尚未完成）：`git init`
添加远程仓库的 URL，其中 `<remote-name>`是自定义名称，`<remote-url>`是远程仓库的 URL：

```bash
git remote add <remote-name> <remote-url>
```

可以使用以下命令确认远程仓库是否已成功添加：

```bash
git remote -v
```

此后，就可以使用 git push 命令将代码推送到远程仓库，或使用 git pull 命令从远程仓库拉取代码。

### Git缓存凭证
```shell
git config --global credential.helper store
```
输入以上命令后，就会保存输入的凭证。可以在以下位置验证：
```shell
cat ~/.git-credentials
```

### Git 配置 SSH 秘钥

1. 在 Git Bash 窗口中输入以下命令进行全局配置

```bash
git config --global user.name "你的Git账号"
git config --global user.email "你的Git邮箱"
ssh-keygen -t rsa -C "你的Git邮箱"
```

输入以下指令测试

```bash
ssh -T git@github.com
```

如果默认的 22 端口不可用，可以改用 ED25519 密钥并让 SSH 走 443 端口：

```bash
# 1. 生成 ED25519 密钥（回车使用默认路径）
ssh-keygen -t ed25519 -C "your_email@example.com"

# 2. 查看公钥并复制到 GitHub
cat ~/.ssh/id_ed25519.pub

# 3. 配置 SSH 使用 443 端口（绕过防火墙）
mkdir -p ~/.ssh
cat >> ~/.ssh/config << 'EOF'
Host github.com
    Hostname ssh.github.com
    User git
    Port 443
    IdentityFile ~/.ssh/id_ed25519
EOF
chmod 600 ~/.ssh/config

# 4. 测试连接
ssh -T git@github.com
```

## 分支与撤销

日常命令能完成一次提交和推送。协作里真正容易出事的是另一类操作：两个分支怎么合、合错了怎么退、只想要其中一次改动怎么摘出来。这些命令动的不是文件，是提交历史本身，所以先把「一次改动停在哪一层」看清楚，否则 reset、rebase 只能靠背。

### 三区模型：一次改动要过四道门

工作区（working directory）、暂存区（staging area，也叫索引 index）、本地仓库（local repository）、远程仓库（remote repository）四个部分，前面那张推送图给的是全貌。拆成表以后，每条命令只搬一层这件事就清楚了：

| 区域 | 里面存的是什么 | 谁能改动它 |
| --- | --- | --- |
| 工作区 | 磁盘上能直接打开的文件 | 编辑器；`git restore <file>`、`git checkout -- <file>` |
| 暂存区 | 下一次提交要用的文件清单和内容引用（索引） | `git add`、`git rm --cached`、`git reset` |
| 本地仓库 | commit 对象链，加上 `main`、`master` 这些分支指针 | `git commit`、`git reset`、`git merge`、`git rebase` |
| 远程仓库 | 别人 `fetch` 得到的那一份 | `git push`，以及别人的 `push` |

| 命令 | 从哪 | 到哪 | 要注意的 |
| --- | --- | --- | --- |
| `git add <file>` | 工作区 | 暂存区 | 只登记内容，不产生提交；同一个文件可以只 add 一半 |
| `git commit` | 暂存区 | 本地仓库 | 生成 commit 对象，当前分支指针前移一格 |
| `git push` | 本地仓库 | 远程仓库 | 推的是提交，工作区和暂存区不参与 |
| `git fetch` | 远程仓库 | 本地仓库的远程跟踪分支 | 只更新 `origin/main`，工作区一动不动 |
| `git pull` | 远程仓库 | 本地仓库和工作区 | 等于 `fetch` 加一次 `merge`（或 `rebase`） |
| `git restore <file>` | 暂存区 | 工作区 | 用暂存区那版盖掉工作区，没 add 的修改就没了 |

`git status` 的提示就是这张表在说话。三种最常见的：

```text
Changes not staged for commit:   改过、没 add —— 工作区领先于暂存区
Changes to be committed:         add 过、没 commit —— 暂存区领先于 HEAD
Untracked files:                 新文件，Git 还没开始跟踪
```

它们对应的下一步分别是 `git add`、`git commit`、先决定要不要跟踪（不跟踪就写进 `.gitignore`）。除此之外还会看到 `Unmerged paths`，那不是「没提交」，是合并冲突，见后面的「冲突解决流程」。

记住这条比背命令有用：**所有「撤销」都是在问「我要把哪一层退回哪一格」**。

### 合并：merge 与 rebase

从 `main` 拉出 `feature/login` 改了三天，这期间 `main` 上合了别人的两个修复。现在要把登录功能放回去。代码的最终结果是同一个，差别在历史长什么样，以及这个差别会带来什么后果。

#### 快进合并（Fast-forward）

如果 `main` 从分叉之后一直没动，合并本身不需要做任何事，只要把 `main` 的指针挪到 `feature` 的末端：

```text
# 起点 A 之后，feature 上有 B、C，main 还停在 A
git switch main
git merge feature/login      # 输出 Fast-forward

# 结果：main 和 feature 指向同一个提交
A --- B --- C   (main, feature)
```

没有产生新提交，历史是一条直线。它的问题也正是「太干净」：看不出 `B`、`C` 是一整块功能、什么时候被合进来。要保留这个信息，用 `git merge --no-ff feature/login` 强制生成一个合并提交，即使当时能快进。合并提交有两个 parent，把分叉的两边收在一起，message 里就能写清这块功能做了什么。

#### rebase：把提交逐个重放

在 `feature` 上执行 `git rebase main`，这个动作叫变基：Git 先找到两条分支的分叉点 `A`，把 `A` 之后的每个提交取出来，依次在 `main` 的最新提交上重新应用一遍，每应用一个就生成一个新提交。

```text
# rebase 前
A --- B --- C          (feature)
  \
   D --- E             (main)

# rebase 后：B、C 被重放到 E 之上，parent 变了，哈希也全变了
A --- D --- E --- B' --- C'   (feature)
              ^
             main
```

提交的内容可能一字不差，但 parent 不同了，**哈希必然变**。新提交和旧提交在 Git 眼里是两件事，这也是后面所有麻烦的根源。

| | merge | rebase |
| --- | --- | --- |
| 历史形状 | 分叉再汇合，多一个合并提交 | 一条直线，没有合并提交 |
| 原有提交的哈希 | 不变 | 全变 |
| 冲突要解几次 | 一次，在合并那一刻 | 每个被重放的提交各一次，可能解好几轮 |
| 适合 | 合进公共分支、已经推送过的分支 | 自己还没推送的分支、推送前整理 |
| 出错时的退路 | `git merge --abort` | `git rebase --abort`，或用 `git reflog` 找回原位置 |

#### 为什么公共分支不要 rebase

rebase 改写的是**已经存在的提交**。这些提交一旦 push 出去，别人的本地仓库、别人基于它开的分支、Pull Request（合并请求）上的讨论都指着旧哈希。你 rebase 完再 push，Git 会拒绝（非快进更新），只能 `--force`；force 之后别人 `pull`，会把自己的旧提交和你的新提交一起拉下来，看上去像每个改动都做了两遍，冲突一大堆，最后往往只能 `git reset --hard origin/main` 丢掉本地的东西。

所以判据只有一条：**只 rebase 别人还没拉过的提交**。`main`、`develop` 这类公共分支，以及已经开了 Pull Request、别人正在 review 的分支，用 merge 或 revert，不用 rebase。

`git pull --rebase` 是另一回事：拉远程更新时，把自己**还没推送**的提交重放到远程最新提交之上，避免产生一条「Merge remote-tracking branch」的垃圾提交。它只重写你本地那些没人依赖的提交，所以是安全的，很多团队直接把 `pull.rebase` 设成 `true`。

#### rebase -i：推送前整理提交

`git rebase -i HEAD~5` 打开编辑器，列出最近 5 个提交，每行前面是一个动作：

| 动作 | 作用 |
| --- | --- |
| `pick` | 保留这个提交 |
| `reword` | 保留，只改 message |
| `squash` | 并入上一个提交，两条 message 都留着，让你编辑合并后的那条 |
| `fixup` | 并入上一个提交，丢掉这条 message |
| `drop` | 删掉这个提交 |

典型场景：一个功能开发过程中攒了「修个 typo」「再改一下」「调试输出忘删了」这类碎提交，push 前压成一个，`main` 的历史才读得下去。message 完全没价值的用 `fixup`，值得留一句的用 `squash`。交互式 rebase 同样重写哈希，所以只在未推送时做；中途乱了 `git rebase --abort` 就回到原样，提交不会丢。

### 撤销：reset、revert、restore

提交错了，先分清三件事：改动还在不在工作区（没提交）、提交还在不在本地（没推送）、提交有没有别人拉到（已推送）。三种处境对应三套命令，混用要么丢代码，要么把别人的历史搞乱。

#### reset 的三个档位

`git reset <commit>` 干的事是把当前分支指针移到 `<commit>`。三个档位的区别只在于**顺手把暂存区和工作区也退不退**：

| 命令 | 分支指针 | 暂存区 | 工作区 | 结果看起来像 |
| --- | --- | --- | --- | --- |
| `git reset --soft HEAD~1` | 退一格 | 不动 | 不动 | 上次提交的内容全在暂存区，可以直接重新 commit |
| `git reset --mixed HEAD~1` | 退一格 | 重置成 HEAD~1 | 不动 | 改动还在，但变回「未暂存」 |
| `git reset --hard HEAD~1` | 退一格 | 重置 | 重置 | 改动消失，工作区干净 |

`--mixed` 是默认档，所以 `git reset HEAD~1` 等于把提交拆掉、改动退回工作区。

`--soft` 最安全，什么都不丢；`--hard` 会把工作区里**已跟踪文件的未提交改动**一起抹掉，这部分 reflog 救不回来——reflog 记的是分支指针的移动，不是文件内容。未跟踪的新文件不受 `reset --hard` 影响，要清掉得用 `git clean`（先加 `-n` 看一眼会删什么）。好消息是 reset 掉的提交本身没有立刻消失，`git reflog` 里能看到，默认 30 天内都可以 `git reset --hard <旧哈希>` 回来。

#### revert：追加一条反向提交

`git revert <hash>` 不改历史，而是生成一条新提交，内容是那个提交的**逆操作**：当时加了什么，现在就删什么。历史变成「做了 → 撤了」，两条都留着。

它存在的理由就是「已经推送」这四个字。别人可能已经把你的提交拉走了，你 reset 掉再 force push，别人的分支和你的就分叉了；别人本地还留着那条提交，下次 pull 会把它带回来，或者炸出一堆冲突。revert 不动历史，别人正常 `pull` 就能拿到这次撤销。

| 处境 | 用什么 | 为什么 |
| --- | --- | --- |
| 提交只在本地，还没 push | `git reset --soft` 或 `--mixed` | 历史只有你有，改掉最干净，不留痕迹 |
| 已经 push 到公共分支 | `git revert <hash>` | 追加反向提交，别人拉得到，不用 force |
| 误合了一个合并提交 | `git revert -m 1 <merge-hash>` | `-m` 指定保留哪个 parent，1 一般是主线那一侧 |

如果目标是把已推送的提交从历史里彻底抹掉（提交了密钥、传了大文件），那不属于撤销，属于重写历史，要全员通知再 force push，做法见上面「清除已经提交中的敏感文件」。

#### 恢复单个文件

reset 和 revert 动的是提交，单个文件用另一套：

| 想做的事 | 命令 | 从哪儿取 |
| --- | --- | --- |
| 丢弃工作区里没 add 的修改 | `git restore <file>` | 暂存区 |
| 把已经 add 的文件撤出暂存区 | `git restore --staged <file>` | 工作区保持不动 |
| 取回某个历史版本的文件 | `git restore --source=HEAD~1 <file>` | 指定的那次提交 |
| 老写法 | `git checkout -- <file>` | 暂存区，等价于第一条 |

这里有个老坑：`git checkout -- <file>` 取的是**暂存区**的版本，不是 HEAD。如果这个文件已经 add 过，暂存区里放的是 add 进去的那一版，checkout 回来的是它，不是上次提交的内容。真要回到上次提交，得写 `git checkout HEAD -- <file>` 或 `git restore --source=HEAD <file>`。

### cherry-pick：只摘一个提交

`main` 上修了一个线上 bug，`release` 分支还停在两周前，只缺这一个修复；或者某个改动误提到了 `dev`，想把它挪到 `feature`。整条分支 merge 会带进一堆不想要的东西。

`git cherry-pick <hash>` 把那个提交的 diff 应用到当前 HEAD 上，生成一个新提交：内容一样，哈希不一样，作者还是原作者，提交者（committer）变成你。多个提交写 `git cherry-pick A B`，区间写 `git cherry-pick A..B`（不含 `A`）。加 `-x` 会在 message 末尾补一行「cherry picked from …」，以后回溯时知道它是从哪来的。

冲突处理和 merge 一样：打开文件改，`git add`，然后 `git cherry-pick --continue`；`--abort` 放弃整个操作回到开始前，`--skip` 跳过当前这个提交继续下一个。

两种不该用的情况要分清：

- 整个分支都要，用 merge。cherry-pick 一个个摘，既慢又会漏。
- 一个提交依赖前面几个提交才能编译，单独摘过来会造出一个编译不过的提交。要么把依赖一起摘，要么换个改法。

还有一点容易被忽略：cherry-pick 的语义是**复制**，不是移动。原分支上那条提交还在，于是仓库里有两份内容相同、哈希不同的提交。以后两边合并时 Git 未必认得出它们是同一件事，可能再让你解一次同样的冲突。

### stash：临时把改动收起来

改到一半，需要立刻切去修一个紧急问题，但手上这些改动还不能提交：可能是半成品，也可能只是不想把历史弄脏。`git commit` 太正式，直接丢弃又白干了。

| 命令 | 作用 |
| --- | --- |
| `git stash push -m "说明"` | 工作区和暂存区的改动存进栈，工作区回到 HEAD 的干净状态 |
| `git stash list` | 看栈里有什么，`stash@{0}` 是最新的一条 |
| `git stash apply` | 取出最新一条，**栈里还留着** |
| `git stash pop` | 取出最新一条，成功后从栈里删掉 |
| `git stash drop` | 手动删掉一条 |
| `git stash show -p` | 看某条 stash 的具体 diff |

`pop` 与 `apply` 的唯一区别就是取完删不删。要在多个分支上试同一个改动，用 `apply`；只在自己分支上接着写，`pop` 更省事。但要注意 `pop` 遇到冲突时**不会**删除条目，冲突之后栈里那条还在，别以为弄丢了。另外，默认不收未跟踪的新文件，半成品里新建的文件要 `git stash push -u` 才进得去。

stash 不是分支：它存的是「相对 HEAD 的差异」，不挂在任何分支上，所以切到别的分支再 `apply` 时，如果那边的对应行已经变了，照样冲突。真要长期保留，`git stash branch <name>` 直接从那条 stash 开一个新分支，比在栈里放着安全得多。

### 冲突解决流程

两个人改了同一个文件的同一段，或者一个人删了文件另一个人还在改它。Git 不会替你选，它把两边的内容都写进文件，用标记隔开，然后停下来等你。

```text
<<<<<<< HEAD
当前分支这一侧的版本
=======
要合进来的那一侧的版本
>>>>>>> feature/login
```

处理步骤：

1. `git status` 看 `Unmerged paths`。`both modified` 是内容冲突，`deleted by us`、`both deleted` 这类是删除与修改撞在一起。
2. 打开文件，删掉 `<<<<<<<`、`=======`、`>>>>>>>` 三行标记，把中间的内容改成你想要的样子。标记不要留着就 add，它会被当普通文本提交进去。
3. `git add <file>`。**add 是「这个文件我解决了」的信号**，Git 靠它把文件从 unmerged 状态里移出来；只删标记不 add，`--continue` 会拒绝。
4. `git merge --continue`。rebase 冲突时是 `git rebase --continue`，cherry-pick 冲突时是 `git cherry-pick --continue`。

想整个放弃，用 `git merge --abort` / `git rebase --abort` / `git cherry-pick --abort`，回到操作开始前的状态，已提交的东西不受影响。冲突文件多的时候，`git diff --name-only --diff-filter=U` 只列出还没解决的那些，比翻 `git status` 快。

#### ours 与 theirs 在 rebase 时会反过来

这是整个流程里最容易错的一处。

| 场景 | ours 指谁 | theirs 指谁 |
| --- | --- | --- |
| 在 `main` 上 `git merge feature` | `main`，你当前所在的分支 | `feature`，被合进来的分支 |
| 在 `feature` 上 `git rebase main` | `main`，**你要变基到的目标分支** | `feature` 上正在被重放的那个提交 |

merge 时 ours 是「我的分支」，符合直觉。rebase 时 Git 的视角是「先把 `main` 摆好，再把你的提交一个个放上去」，于是你自己的改动反而成了 theirs。`git checkout --ours <file>` 在 rebase 冲突里拿到的是 `main` 的版本，不是你的。判断时别看标签，看内容：`=======` 上面那半是 ours，下面那半是 theirs。图形界面的冲突面板写「保留当前 / 保留传入」，对应的也是这两侧，rebase 时同样会反过来。

### 合并与撤销怎么选

| 处境 | 用什么 | 为什么 |
| --- | --- | --- |
| 工作区改了，还没 add，想扔掉 | `git restore <file>` | 用暂存区覆盖工作区 |
| 已经 add，还没 commit | `git restore --staged <file>`，需要时再 `git restore <file>` | 先撤出暂存区，再决定改不改 |
| 已经 commit，还没 push | `git reset --soft HEAD~1`（保留改动）或 `--mixed`（退回未暂存） | 历史只有你有，改掉不留痕迹 |
| 已经 push，想撤销某次改动 | `git revert <hash>` | 追加反向提交，别人拉得到 |
| 只想把某一个提交拿过来 | `git cherry-pick <hash>` | 不合并整条分支 |
| 想把几个碎提交压成一个 | `git rebase -i` 加 `squash` / `fixup` | 只能在未推送时做 |
| 临时切分支，改动还不能提交 | `git stash push -m` | 收进栈，切回来再 `pop` |
| 功能分支要合回 `main` | `git merge --no-ff`，或按团队约定 rebase 后再快进 | 保留合并点，便于回溯这块功能 |
| 合到一半发现不对 | `git merge --abort` / `git rebase --abort` | 回到操作前，已提交的不动 |

一条判据能覆盖大半场景：**看这条提交有没有别人拉过**。没有，历史是你自己的，reset、rebase、`git commit --amend` 随便用；有，就只能往前追加（revert、新的修复提交），任何「回到过去」的操作都要先问一句「别人手上那份怎么办」。

## Github玩法

[GitHub中文社区](https://www.github-zh.com/)

### 维护个人主页

建立和用户名同名的仓库，该仓库的README.md会显示在个人主页。比如：
https://github.com/HanphoneJan/

### GithubPage文档

创建一个新的仓库，仓库名设置为如下格式：`<username>.github.io`
可以在仓库设置中选择Change Theme，选择自己喜欢的主题。在Pages选择分支才能正确显示，一般单独开一个分支用来显示网页。
每个账户最多一页网站，每个仓库最多一页网站

```plaintext
http(s)://<owner>.github.io
http(s)://<owner>.github.io/<repositoryname>
```

[HanphoneJan.github.io |寒枫](https://hanphonejan.github.io/)

### 如何在Github上维护公开项目

每个开发者拥有自己仓库的写权限和其他所有人仓库的读权限。这种情形下通常会有个代表“官方”项目的权威的仓库。
要为这个项目做贡献，你需要从该项目克隆出一个自己的公开仓库，然后将自己的修改推送上去到某个分支。接着你可以请求官方仓库的维护者拉取更新合并到主项目。
维护者可以将你的仓库作为远程仓库添加进来，在本地测试你的变更，将其合并入他们的分支并推送回官方仓库。
[三分钟让你也拥有一个很酷炫的GitHub展示页面(保姆级教程)-腾讯云开发者社区-腾讯云](https://cloud.tencent.com/developer/article/1866501)

### 下载 Github 仓库的某个文件夹

Github不提供直接下载某个文件夹的功能，但是有这里一个非常好用的工具，推荐：[GtiHub 仓库文件夹下载 | DownGit](https://tool.mkblog.cn/downgit/#/home)

# SVN

Subversion，集中式版本控制系统，许多 2010 年前的开源项目（如早期 Apache 项目）仅支持 SVN 托管，SVN 支持显式文件锁定（`svn lock`），**适合二进制文件协作**（如 PSD/AI 设计稿），

## Git与SVN对比

| 对比维度           | Git                                                               | SVN                                                           |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| **版本模型** | 分布式版本控制（Distributed VCS），每个开发者本地有完整代码库副本 | 集中式版本控制（Centralized VCS），依赖中央服务器存储完整版本 |
| **工作流程** | 本地提交 → 分支协作 → 远程同步                                  | 中央服务器 → 本地修改 → 提交到中央服务器                    |
| **离线操作** | 完全支持，本地可提交、查看历史、创建分支                          | 仅支持本地修改，提交 / 查看历史需联网                         |

1. **分支创建与管理**

- Git：分支创建为轻量级操作（仅创建指针），耗时毫秒级，支持并行开发多特性分支（如 `feature/login` `fix/bug123`）
- SVN：分支为文件复制操作，需占用大量存储空间，分支管理成本高

2. **协作模式**

- Git：支持分布式协作，开发者可从任意远程仓库拉取代码，通过 `pull request`机制审核合并
- SVN：所有变更需提交到中央服务器，协作依赖单一代码库，冲突解决更复杂

Git的主要缺点在于：1. **大文件存储**： 普通 Git 对大文件不友好（每次修改需存储完整差异），推荐使用 Git LFS（Large File Storage）将大文件单独管理 2. **二进制文件**：对二进制文件控制精度低。

## 版本控制

![SVN版本管理.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/learn/SVN%E7%89%88%E6%9C%AC%E6%8E%A7%E5%88%B6.webp)

![SVN开发者与服务器提交获取.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/learn/SVN%E6%9C%BA%E5%88%B6.webp)

# DAM

Digital Assets Management，即数字资产管理。帮助企业高效管理海量数字资产，提升内容复用率、协作效率和品牌一致性。
数字资产是 DAM 流程的一个关键组件。 它是归企业或个人所有的有价值的任何文件类型，采用数字格式，可以通过元数据进行搜索，包括访问权限和使用权限。 数字资产种类很多，包括但不限于：文件，图像，音频，视频，动画，媒体文件，图形，PPT 演示文稿，PDF 文档，Office 文档，任何包含使用权限的数字媒体
