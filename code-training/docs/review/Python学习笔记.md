[简介 - Python 教程 - 廖雪峰的官方网站](https://liaoxuefeng.com/books/python/introduction/index.html)

## Python 安装

- Gzipped source tarball：使用 `gzip`压缩算法（.tar.gz 格式），是一种传统的压缩方式，兼容性好，压缩和解压速度较快，但压缩率中等。
- XZ compressed source tarball：使用 `xz`压缩算法（.tar.xz 格式），是一种更新的压缩方式，压缩率更高（相同内容下文件更小），但压缩和解压时需要消耗更多的计算资源和时间。

完整版本是带有二进制安装程序的版本，处于维护更新阶段的版本只会推出不带二进制安装程序的完整错误修复版本

自己从源码编译（以 3.10.12 为例，官方安装包也是这样打出来的）：

1. 装 Visual Studio 2022，勾选「使用 C++ 的桌面开发」；
2. 解压源码或 `git checkout v3.10.12`，进入 `PCBuild` 目录；
3. 执行 `.\get_externals.bat` 拉取编译依赖（用 NuGet 下载，需要联网）；
4. 再进 `Tools\msi` 执行一次 `.\get_externals.bat`（打安装包用的 WiX）；
5. 执行 `.\buildrelease.bat -h` 看参数，按需选 32/64 位；`-o` 输出目录建议就放在 `PCBuild` 下。

两个常见报错：`MSB4062 ... 未能加载 WixTasks.dll` 是没开 .NET Framework 3.5，在「启用或关闭 Windows 功能」里勾上；`MSB8020 无法找到 v143 的生成工具` 是缺 `MSVC v143 - VS 2022 C++ ARM64/ARM64EC build tools`，在 VS Installer 的单个组件里补装。3.11 之后官方只做安全修复，自己编更容易碰到后者。

### Python 解释器

Python 语言有多种实现：CPython 是用 C 实现的官方版本，命令行里的 `python` / `python3` 默认就是它，本笔记以 CPython 3.11+ 为基线（示例在 3.13 上验证过）；PyPy 带即时编译，适合纯 Python 的长跑程序；Jython 运行在 JVM（Java Virtual Machine，Java 虚拟机）上；IronPython 运行在 .NET 上。第三方库和 C 扩展通常优先兼容 CPython。Python 2 和 Python 3 语法不兼容，新项目一律用 Python 3。

## 虚拟环境管理

### venv

Python内置虚拟环境管理模块

```bash
# 创建
python -m venv <name>
# 激活
<name>\Scripts\activate # windows
source myenv/bin/activate # linux
```

### uv

[astral-sh/uv：一个极其快速的Python包和项目管理器，用Rust编写。](https://github.com/astral-sh/uv)
uv 是由 Astral 公司开发的新一代 Python 包管理器，旨在解决传统工具（如 pip、conda）在速度、可靠性和易用性上的痛点，其核心定位是 “更快、更高效的 Python 依赖管理工具”。

- 兼容 pip 的核心功能（如安装、卸载、升级包），同时支持虚拟环境管理（替代 venv 或 virtualenv）
- 支持 `pyproject.toml` 规范（Python Enhancement Proposal 621，第 621 号 Python 增强提案），统一管理项目元数据和依赖，替代传统的 `setup.py` 和 `requirements.txt`。
-  `uv.lock` 文件（类似 npm 的 `package-lock.json`），
- 可直接读取 `requirements.txt` 文件，平滑迁移现有项目，无需修改依赖声明格式。

```shell
# On macOS and Linux.
curl -LsSf https://astral.sh/uv/install.sh | sh
```

```shell
# On Windows.
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

```shell
# 创建名为 .venv 的虚拟环境（默认）
uv venv

# 激活环境（macOS/Linux）
source .venv/bin/activate

# 激活环境（Windows）
.venv\Scripts\activate

# 为当前项目固定 Python 3.11
uv python pin 3.11

uv sync
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### 包管理

```shell
# ====================== 包安装相关 ======================
# 1. 安装最新版本的指定包（以 requests 为例）
uv pip install requests

# 2. 安装特定版本的指定包（精确版本号）
uv pip install requests==2.31.0

# 3. 从 requirements.txt 文件批量安装所有依赖
uv pip install -r requirements.txt

# 4. 安装包到开发环境（仅开发时使用，如测试工具 pytest）
uv pip install --dev pytest

# ====================== 包更新/卸载相关 ======================
# 5. 升级指定包到最新版本
uv pip upgrade requests

# 6. 卸载指定包
uv pip uninstall requests

# ====================== 依赖导出相关 ======================
# 7. 导出当前环境所有已安装的依赖到 requirements.txt
uv pip freeze > requirements.txt

# 8. 仅导出生产环境依赖（排除 --dev 安装的开发依赖）
uv pip freeze --production > requirements.txt
```

### pyproject.toml

### Anaconda

不要使用 miniconda，没必要。
[Anaconda 安装教程（2025 年保姆级超详解）【附安装包+环境玩转指南】 - 知乎](https://zhuanlan.zhihu.com/p/1896552549621936802)
添加系统环境变量

```
D:\anaconda3
D:\anaconda3\Scripts
D:\anaconda3\Library\bin
```

配置虚拟环境的存放路径：**打开 `Anaconda Navigator`点击左上角的 `File -> Preference -> Configure Conda`**，添加

```
envs_dirs: [D:\Anaconda3\envs,D:\anaconda3 ]
```

会依次查找数组中的路径。需要确保用户对文件夹有足够权限。
结合 pycharm 使用 ： 需要选中 D:\anaconda3\condabin\conda.bat。

#### 常用命令

添加镜像

```bash
附加库
pytorch
# 添加下载源
conda config --add channels conda-forge
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/cloud/pytorch/
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/pkgs/free/
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/pkgs/main/
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/cloud/conda-forge/
#设置搜索时显示通道地址
conda config --set show_channel_urls yes
conda config --remove-key channels
conda clean --all #清除缓存
# 给pip配置镜像
python -m pip install -i https://pypi.tuna.tsinghua.edu.cn/simple --upgrade pip
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
```

请将 anaconda/Scripts 写进环境变量中

几组常用命令的语义和容易记混的地方（`-n` 与 `--name` 等价；`--version` 的短选项是 `-V`，大写）：

```
conda create -n d2l python=3.xx.xx
conda activate xxx
conda deactivate
conda remove
conda remove --name env_name --all
conda update
conda create -n env_name python=3.8
conda env list
命令行输入 python进入python环境，输入quit()退出
```

- `conda env list`、`conda info -e`、`conda info --envs` 三条等价，列表里带 `*` 的是当前环境。
- `conda activate` 不带参数就是回 base，`conda deactivate` 也是回 base（4.6 之前的版本要写 `source activate` / `activate`）。
- 导出环境用 `conda env export --name myenv > myenv.yml`，对方 `conda env create -f myenv.yml` 还原成同一套依赖。
- `conda list` 里 build 一列写着 `pypi` 的包就是 pip 装的；conda 装的包统一缓存在 `anaconda3/pkgs`，另一个环境装同一个包时直接复制，不会重新下载。
- `conda clean -p` 清没人用的包，`conda clean -y --all` 连索引缓存和 tar 包一起删，装久了能腾出几十 GB。
- conda 一次性求解整套依赖，pip 是逐条安装；只有 conda 装不上时才退回 pip，装完别再用 conda 动同一个包。

动手学深度学习环境配置：老老实实一步一步来，下载慢优先挂梯子，其次镜像源。**优先使用 conda 依赖管理!不要混用**pip 和 conda，可能会有调用上的问题！如果混用，pip安装的也需要pip卸载！

torch 和 pytorch 是不一样的

`torch` 是包名，`PyTorch` 是项目名：`pip install torch` 装的是 PyTorch 的 Python 包，代码里 `import torch` 导入的也是它。名字里的 Torch 指更早的 Lua 版深度学习框架（底层 C、接口 Lua 语言），PyTorch 是它在 Python 上的重写，所以生态、调试工具和第三方库都跟 Python 走。

日常不需要区分两者：说「PyTorch」指框架，说「torch」指那个包和 `torch.xxx` 命名空间。

#### d2l

```bash
# 在创建环境时就指定软件包版本，conda 默认源没有d2l，记得配置下载源
conda create --name d2l python=3.9.22 d2l=0.17.6 ipykernel  # d2l 0.17.6 支持的最高版本
conda activate d2l
nvcc --version  显示本机cuda版本
conda remove --name d2l --all
pip uninstall torch torchvision torchaudio
# 教材对应的环境
python=3.9
pip install torch==1.12.0
pip install torchvision==0.13.0
pip install d2l==0.17.6  -i https://mirrors.aliyun.com/pypi/simple/ --trusted-host mirrors.aliyun.com

# 使用pip安装适用于本机的
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121
pip install pandas matplotlib tqdm numpy
pip install --upgrade setuptools
pip install d2l
pip cache purge 清除缓存
# 使用conda安装适用于本机的
conda install pytorch # 直接安装肯会默认安装cpu版本的，且不一定符合本机器。
# 最好一并执行。torchvision与torchaudio 也是必须的
conda install pytorch torchvision torchaudio pytorch-cuda=12.1 -c nvidia -c pytorch
conda install cudatoolkit=12.1 -c pytorch
conda install tqdm
solving environment时间可能很长，下载过程也可能卡住，耐心等待
```

#### tensorflow

```shell
conda install tensorflow
conda install keras #Keras提供了更高级的API，使得构建模型比TensorFlow更简单。自从2017年起，Keras被添加到TensorFlow核心中
```

import tensorflow.keras 提示找不到可以通过改为**import tensorflow.python.keras** 来消除警告，但好像会遇到下一个错误（哭
以下错误是由于 tensorflow.python.keras 方式引用和 keras 引用混合

```
TypeError: The added layer must be an instance of class Layer. Found: <Dense name=L1, built=False>
```

#### 内核

运行 Jupyter Notebook（.ipynb 文件）必须连接到一个内核（kernel），一个与 Jupyter 交互的进程，必须关联到某个 Python 环境（或其他语言环境），负责执行代码。

```bash
conda install ipykernel 利用ipykernel库将该虚拟环境写入到jupyter中
注意：name后跟当前环境名
python -m ipykernel install --user --name d2l --display-name d2l
# 列出所有内核
jupyter kernelspec list
# 删除内核
jupyter kernelspec remove <kernel_name>
```

Anaconda 的 PATH 除了安装目录和 `Scripts`，还要加 `Library\mingw-w64\bin`（用 C 扩展时才需要）、`Library\usr\bin`、`Library\bin`（jupyter 的动态库在这里）。加完必须重开终端，再用 `conda --version`、`conda info` 确认能认到。

`conda activate` 报 `invalid choice: 'activate'`，是当前 shell 还没被 conda 初始化（新版 Anaconda 不再自带 `activate` 脚本）。执行一次 `conda init`，它只改 shell 的启动脚本，不动已经建好的环境；然后重启终端或 VS Code，`conda activate xxx` 就能用了。

如果接着报 PowerShell「禁止运行脚本」（`profile.ps1` 无法加载），以管理员身份打开 PowerShell 执行 `set-executionpolicy remotesigned`，再重开终端。

### Pycharm

项目虚拟环境 venv ，在项目文件夹中

PyCharm>file> setting>Project :项目名称>Python Interpreter > 点击+，添加依赖包

[Pycharm 创建并管理虚拟环境 - 知乎](https://zhuanlan.zhihu.com/p/640957757)

Jupyter Notebook 主要是安装后需要启动 jupyter 内核 然后通过网络端口访问（需要 token）
在 pycharm 中配置同理

Jupyter 支持一直只在 PyCharm Professional 里提供（Community 版打开 `.ipynb` 只能当文本看），学生可以申请免费的 Professional 授权。配置流程：

1. 项目里新建一个 `.ipynb` 文件，打开后点工具栏右上角的 Jupyter 服务器选项；
2. 另开一个终端（用 Anaconda 就在 Anaconda Prompt 里）跑 `jupyter notebook`，它会打印两个带 `?token=` 的地址，任选一个粘进 PyCharm；
3. 那个终端窗口一直不能关 —— notebook 的内核就跑在里面，PyCharm 只是编辑器。关掉之后再连会要 token，这时只填 `token=` 后面那一串。

想免掉每次输 token 就设密码：`jupyter notebook --generate-config` 生成 `jupyter_notebook_config.py`，在 Python 里执行 `from jupyter_server.auth import passwd; passwd()`（输入密码时不回显；Notebook 6 时代是 `from notebook.auth import passwd`），把结果填到配置文件的 `c.ServerApp.password`（Notebook 6 是 `c.NotebookApp.password`），重启内核。

两个常见的坑：

- **notebook 的环境和 PyCharm 右下角解释器不是一回事。** notebook 的代码跑在内核自己的环境里；要让某个 conda 环境出现在内核下拉里，得在那个环境里 `conda install ipykernel`，重启内核后在工具栏的环境下拉里选。
- notebook 里 `import` 不到同目录的 `.py`，把项目路径加进去：`sys.path.append("项目路径")`；改了 `.py` 想在 notebook 里立刻生效，先 `%load_ext autoreload` 再 `%autoreload 2`。

如果要更换解释器，需要先设置解释器为空，再设置。

#### Linux 环境

下载 `.tar.gz` 解压即可，没有安装过程：

```bash
tar zxf pycharm-community-2021.3.1.tar.gz
cd pycharm-community-2021.3.1/bin
./pycharm.sh
```

第一次建虚拟环境报 `Failed to create virtual environment`，是 Ubuntu 默认没装 `setuptools`，补一句 `sudo apt install python3-setuptools` 再建一次。

建完用 `Tools → Create Desktop Entry...` 生成桌面和任务栏图标。要彻底卸载，删掉解压目录和配置目录 `~/.PyCharmCE2021.3.1`（Professional 是 `~/.PyCharm2021.3`）。

[Python 虚拟环境创建（venv） | 菜鸟教程](https://www.runoob.com/python3/python-venv.html)

### Vscode

按 `Ctrl+Shift+P` 打开命令面板
输入"Python: Select Interpreter"，选择已安装的 Python 版本

完整一点的配置：

- 先装扩展商店里的 **Python**（Microsoft 官方那个），补全、调试、测试、解释器切换都由它提供；
- `Ctrl+Shift+P` → `Python: Create Environment` 建虚拟环境（选 Venv 或 Conda），工作区里会出现 `.venv` / `.conda` 目录；
- 运行时点编辑器右上角的 ▶（Run Python File in Terminal），或选中几行按 `Shift+Enter` 在终端里逐行执行；
- 调试按 `F9` 在行号左边下断点、`F5` 启动，第一次会让你选 `Python File`，VS Code 在 `.vscode/launch.json` 里生成配置。常改的几项：`program` 用 `${file}` 表示当前文件，`args` 传给程序，`env` / `cwd` 设环境和相对路径的基准，`justMyCode` 设成 `false` 才能单步进标准库；
- 在项目目录里执行 `code .` 直接以该目录为工作区，`code` 命令要先加进 PATH。

### Jupyter Notebook/Lab

一个基于 ipython 的集文本、图片、代码于一体的轻量级文本编译器。

安装 anaconda 时就自带 jupyter notebook，但是 jupyter notebook 中 base 环境的内核，我们需要让 jupyter-notebook 中与 anaconda 一样有不同的虚拟环境及对应的内核。JupyterLab 是一个相对 notebook 更强大的 IDE（Integrated Development Environment，集成开发环境）。

```shell
conda install juypter
```

#### 配置

[真是绝了！史上最详细的 Jupyter Notebook 入门教程-腾讯云开发者社区-腾讯云 (tencent.com)](https://cloud.tencent.com/developer/article/1091924)

[2-Jupyter Notebook 介绍、安装、配置与使用 - 指尖下的世界 - 博客园](https://www.cnblogs.com/luzhanshi/articles/18803189)

jupyter 的配置是全局的

_虽然可以用于查看配置文件所在的路径，但主要用途是是否将这个路径下的配置文件恢复为默认配置文件。 如果你是第一次安装 notebook，那么不会出现提示；若文件已经存在，使用这个命令之后会出现询问即“用默认配置文件覆盖此路径下的文件吗？”，如果按“y”，则完成覆盖，那么之前所做的修改都将失效；如果只是为了查询路径，那么一定要输入“N”_

```bash
jupyter notebook --generate-config
```

位于 C:\Users\11955\.jupyter
设置密码

```shell
jupyter notebook password
12345678
```

```shell
conda install -c conda-forge ipympl matplotlib
conda install -c conda-forge jupyterlab-widgets
conda install -c conda-forge widgetsnbextension
```

#### 为每个虚拟环境设置对应的 jupyter 内核

首先在对应的虚拟环境中执行

```shell
conda install ipykernel
```

创建对应的 kernel 文件

```shell
conda install -n kernel_name ipykernel

```

写入对应的配置

```shell
python -m ipykernel install --user --name kernel_name --display-name "kernel_name"
```

`import torch` 在 notebook 里报 `ModuleNotFoundError`、命令行却能导入，说明笔记本连的内核不是装了 torch 的那个环境。三种修法：

- 先看清楚当前内核是谁：`import sys; print(sys.executable)`，然后把 torch 装到那个环境；
- 或者给装了 torch 的环境注册内核：在该环境里 `conda install ipykernel`，再执行上面那条 `python -m ipykernel install`，重启 notebook 后在 Kernel 菜单里选它；
- 装 `nb_conda`（`conda install nb_conda`）会让 Kernel 菜单直接列出所有 conda 环境，省掉逐个注册。

#### 常用命令

```
jupyter-notebook  启动命令
jupyter-notebook -h
```

可以在 ipynb 文件中直接 pip install 导入包

```py
%matplotlib inline 魔法命令，为 Python 解释器赋予额外的功能，将 Matplotlib 所生成的图形直接嵌入到 Notebook 单元格的输出区域，而非开启一个独立的图形窗口
#@save 保存到当前运行的python运行环境，使得不同代码块间能够共享，d2l依赖
!pip install ……  安装某个依赖
!nvidia-smi 查看本机GPU
```

找到某个库的超快方式，例如（注意，路径不区分大小写）

```python
import d2l
print(d2l.__file__)
```

cell 为蓝色即可操作状态，连按 D 键即可删除

右上角的圆圈代表 kernal 状态，空心圆代表正常

在 Jupyter Notebook（`.ipynb` 文件）中，**同一内核下的不同代码块（Cell）共享全局作用域**，因此可以互相访问定义的变量。

显示行号 菜单栏 View------Toggle Line Numbers 或 show line number

## 问题

### JupyterNotebook 覆盖输出

在 Jupyter Notebook 中，只有**最后一行没有赋值的表达式**会自动显示输出，其他行的结果默认不显示。通过添加 `print()`，可以强制将每一步的结果输出到单元格中，且所有输出会按代码执行顺序依次保留，不会被后续输出覆盖。

### 多进程问题

在 Windows 系统中，Python 的多进程实现使用 `spawn` 方法，这意味着每个子进程都会重新导入主模块。如果你的类定义在主模块中（即直接在 Python 脚本文件中），子进程在导入主模块时可能无法正确找到这些类定义，从而导致 `AttributeError`。

将类定义移到单独的模块中可以解决这个问题，因为子进程可以正确导入和访问这些模块中的类定义。

**也可以在创建 DataLoader 时设置 `num_workers=0`，这会强制使用主进程加载数据，避免多进程相关的序列化问题。**

使用 d2l 自带库函数时，在 d2l/torch.py 中 将 `num_workers = d2l.get_dataloader_workers()`改为 `num_workers = 0`

不使用 multiprocessing 模块

### Could not determine npm prefix: WinError 2

系统找不到指定的文件。
找到 anaconda\Lib\site-packages\jupyter_lsp 文件夹下的 types.py,以管理员身份打开，修改

```python
def _npm_prefix(self):
    try:
        return (
            subprocess.run(["npm.cmd", "prefix", "-g"], check=True, capture_output=True)
            .stdout.decode("utf-8")
            .strip()
        )
    except Exception as e:  # pragma: no cover
        self.log.warn(f"Could not determine npm prefix: {e}")
```

### Failed to instantiate the extension manager pypi.

在 JupyterLab 中，扩展管理器（Extension Manager）默认主要面向 PyPI 源的扩展。暂时，没解决。

```shell
conda install conda-forge::httpx=0.27.2
conda install httpx~=0.28.0
```

将 httpx 降级到 0.28.0 之前的版本

### AttributeError: module ‘torch‘ has no attribute ‘version‘

找不到 attribute `version`是因为 `__version__`前后是两个 `_`，就开始找如何修改 `version`变成 `__version__`
解决办法：安装好 pytorch 之后，在 torch 相同路径下会产生一个 conda 文件夹，进入路径 `:\Anaconda\Lib\site-packages\conda`找到'`_version.py`文件将其修改为 `__version__.py`，问题解决！

### 使用 matplotlib 绘图中文字符显示问题：UserWarning: missing from current font.

#### 代码中设置字体

```python
import matplotlib.pyplot as plt
plt.rcParams["font.family"] = ["SimHei"] # 设置为电脑自带字体，Mac可以设置为Arial Unicode MS
# 设置正常显示符号
plt.rcParams["axes.unicode_minus"] = False
```

### jupyter 启动找不到 xxx.html

浏览器打开 notebook 后跳到 `file:///C:/Users/<用户名>/AppData/Roaming/jupyter/runtime/jpserver-xxxx-open.html`，提示文件不存在：Jupyter 启动时会在 `%APPDATA%\jupyter\runtime\` 写一个带 token 的跳转文件，被清理工具或杀毒软件删掉就会这样。

应急办法是手动去那个目录打开文件。要根治就在配置文件里关掉跳转文件：`jupyter notebook --generate-config` 生成配置，找到 `c.ServerApp.use_redirect_file`，改成 `False`（没有这一行就自己加一条），保存后重启。

```python
# Default: True
c.ServerApp.use_redirect_file = False
```

### conda创建环境报错

An unexpected error has occurred. Conda has prepared the above report. If you suspect this error is being caused by a malfunctioning plugin, consider using the --no-plugins option to turn off plugins.
出现这种报错可能出现的情况是 .condarc 文件没有删除，先检查.condarc文件是否存在，是conda配置文件，比如存储镜像源

```bash
conda config --show-sources
```

删除该文件再创建环境

### 编码问题

使用自带库函数读取文件编码不对。打开对应的文件（如 `d2l/torch.py`），找到 `_read_wiki` 函数（通常在 2350 行左右），修改代码。删除相应的**pycache**文件夹中的缓存

```python
# 原始代码
with open(file_name, 'r') as f:
    lines = f.readlines()

# 修改为
with open(file_name, 'r', encoding='utf-8', errors='replace') as f:
    lines = f.readlines()
```

## 第一个 Python 程序

### 使用文本编辑器

Python 源码保存为 `.py` 文件，用 `python hello.py` 运行（Linux/macOS 上可能是 `python3`）。文件第一行可以写 `#!/usr/bin/env python3`，Linux/macOS 下加执行权限后可直接 `./hello.py` 运行；Windows 会忽略这行。

交互式环境（在终端直接输入 `python` 进入，提示符 `>>>`）会把每行表达式的结果自动打印出来；直接运行 `.py` 文件时，只有 `print()` 才会输出。

### 输入和输出

`print()` 输出，多个值用逗号分隔，默认空格分隔、结尾换行：

```python
print('hello', 'world')               # hello world
print('a', 'b', sep=', ', end='!\n')  # a, b!
```

`input()` 从标准输入读一行字符串（末尾换行会被去掉），常配合 `int()` / `float()` 转换：

```python
name = input('请输入名字: ')
age = int(input('请输入年龄: '))
print(f'{name} 明年 {age + 1} 岁')
```

格式化输出有三种常见写法，推荐 f-string：

```python
name, score = 'Bob', 90.5
print('name=%s score=%.1f' % (name, score))
print('name={} score={:.1f}'.format(name, score))
print(f'name={name} score={score:.1f}')
```

## 基础

### 数据类型和变量

Python 是动态类型语言：变量本身没有类型，名字指向对象，对象的类型在运行时确定。常用内置类型：

| 类型 | 例子 | 说明 |
|---|---|---|
| `int` | `42`, `0x2a`, `0b1010`, `1_000_000` | 任意精度整数 |
| `float` | `3.14`, `1.2e-3` | 双精度浮点数；`0.1 + 0.2 == 0.3` 为 `False` |
| `str` | `'hello'`, `"中文"` | 不可变字符串 |
| `bool` | `True`, `False` | `bool` 是 `int` 的子类，`True == 1` |
| `NoneType` | `None` | 表示“没有值”，不是 `0` 也不是空串 |
| `bytes` | `b'abc'` | 不可变字节串 |

```python
a = 10
b = 3
print(a / b)      # 3.333...，/ 总是浮点除法
print(a // b)     # 3，整除（向下取整）
print(a % b)      # 1，取余
print(a ** b)     # 1000，幂
print(0b1010, 0o12, 0x1f, 1_000_000)
print(type(a), type(3.14), type('x'), type(True), type(None))
print(int('12'), float('3.5'), str(123), bool(''))   # 显式转换
```

字符串写法：

```python
print('it\'s ok')            # 反斜杠转义
print("it's ok")             # 外层用双引号可以省掉转义
print('line1\nline2\t!')     # \n 换行，\t 制表
print(r'C:\new\test.txt')    # 前缀 r：原始字符串，反斜杠不转义
print('''第一行
第二行''')                  # 三引号可以写多行
print('中文'.encode('utf-8'))                  # str -> bytes
print(b'\xe4\xb8\xad\xe6\x96\x87'.decode('utf-8'))  # bytes -> str
```

`if x:` 按真值判断：`0`、`0.0`、`''`、`[]`、`{}`、`set()`、`None`、`False` 都当作假。判断“是否为 `None`”要写 `is None` / `is not None`，不要写 `== None`。

变量名区分大小写，只能用字母、数字和下划线，不能以数字开头；`PI = 3.14` 这种全大写名字是“常量”的约定，Python 不会强制禁止修改。

### 字符串和编码

| 字符 | ASCII（American Standard Code for Information Interchange，美国信息交换标准代码） | Unicode           | UTF-8（Unicode Transformation Format 8-bit，8 位 Unicode 转换格式） |
| ---- | -------- | ----------------- | -------------------------- |
| A    | 01000001 | 00000000 01000001 | 01000001                   |
| 中   |          | 01001110 00101101 | 11100100 10111000 10101101 |

在计算机内存中，统一使用 Unicode 编码，当需要保存到硬盘或者需要传输的时候，就转换为 UTF-8 编码。浏览网页的时候，服务器会把动态生成的 Unicode 内容转换为 UTF-8 再传输到浏览器。

在 Python 3 版本中，字符串是以 Unicode 编码的。
由于 Python 的字符串类型是 `str`，在内存中以 Unicode 表示，一个字符对应若干个字节。如果要在网络上传输，或者保存到磁盘上，就需要把 `str`变为以字节为单位的 `bytes`。

```python
>>> 'ABC'.encode('ascii')
b'ABC'
>>> '中文'.encode('utf-8')
b'\xe4\xb8\xad\xe6\x96\x87'
>>> '中文'.encode('ascii')
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
UnicodeEncodeError: 'ascii' codec can't encode characters in position 0-1: ordinal not in range(128)
```

```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
```

第一行注释是为了告诉 Linux/OS X 系统，这是一个 Python 可执行程序，Windows 系统会忽略这个注释；第二行注释是为了告诉 Python 解释器，按照 UTF-8 编码读取源代码，否则，你在源代码中写的中文输出可能会有乱码。

字符串输出：在 Python 中，采用的格式化方式和 C 语言是一致的，用 `%`实现

str 是不变对象

```python
>>> a = 'abc'
>>> a.replace('a', 'A')
'Abc'
>>> a
'abc'
>>> b = a.replace('a', 'A')
>>> b
'Abc'
```

**对于不变对象来说，调用对象自身的任意方法，也不会改变该对象自身的内容。相反，这些方法会创建新的对象并返回，这样，就保证了不可变对象本身永远是不可变的。**

### 核心数据结构

#### 列表 list

list 是一种有序的集合，可以随时添加和删除其中的元素。类似于数组，但无须手动分配空间，使用方法对列表进行操作。

```python
>>> classmates = ['Michael', 'Bob', 'Tracy']
>>> classmates
['Michael', 'Bob', 'Tracy']
>>> len(classmates)
3
>>> classmates[0]
'Michael'
>>> classmates[-1]
'Tracy'
>>> classmates.append('Adam')
>>> classmates.insert(1, 'Jack')
>>> classmates
['Michael', 'Jack', 'Bob', 'Tracy', 'Adam']
>>> classmates.pop()
'Adam'
>>> classmates.pop(1)
'Jack'
>>> classmates
['Michael', 'Bob', 'Tracy']
```

脚本操作符，
\+ 号用于组合列表，\* 号用于重复列表

```python
my_list = ['Hello', 'World', 'Python']

result = ' '.join(my_list)
print(result)  # 'Hello World Python'
result = ''.join(my_list)
print(result)  # 'HelloWorldPython'
```

#### 元组 tuple

Python 的元组与列表类似，不同之处在于元组的元素不能修改。元组使用小括号，列表使用方括号。因为 tuple 不可变，所以代码更安全。
适用于固定数据（如坐标、数据库记录），可作为字典的键（因其不可变性）
这是因为括号()既可以表示 tuple，又可以表示数学公式中的小括号，这就产生了歧义，因此，Python 规定，这种情况下，按小括号进行计算，计算结果自然是 1。
所以，只有 1 个元素的 tuple 定义时必须加一个逗号,，来消除歧义

```python
>>> t = ('a', 'b', ['A', 'B'])
>>> t[2][0] = 'X'
>>> t[2][1] = 'Y'
>>> t
('a', 'b', ['X', 'Y'])
```

![python元组.webp](https://file.hanphone.cn/gh/HanphoneJan/public-pictures/learn/python%E5%85%83%E7%BB%84.webp)

#### a, b = b, a语法糖

Python 的元组打包（tuple packing）和序列解包（sequence unpacking）语法糖。

实现原理
右侧表达式先求值：b, a 会被解释器计算为一个临时元组 (b, a)（元组打包）。

左侧解包赋值：这个临时元组中的元素依次赋值给左侧的变量 a 和 b（序列解包）。

整个过程等价于：

```python
temp = (b, a)
a = temp[0]
b = temp[1]
```

但由于这个临时元组是隐式创建的，并且在赋值完成后立即被销毁，所以从代码层面看起来就像直接交换了值。

底层优化（CPython）：对于两个变量的交换，解释器并不一定真的创建元组对象。Python 3.10 及之前用 `ROT_TWO` 交换栈顶两个元素，3.11+ 改成 `SWAP 2`，3.13 进一步优化成 `LOAD_FAST_LOAD_FAST` / `STORE_FAST_STORE_FAST`，都是字节码级的交换。

#### 字典 dict

字典的每个键值 **key:value** 对用冒号 **:** 分割，每个键值对之间用逗号 **,** 分割，整个字典包括在花括号 **{}** 中 。类似 map。键值对哈希表结构。
常用方法：.get()避免 KeyError、.items()遍历键值对、字典推导式生成
和 list 比较，dict 有以下几个特点：

1. 查找和插入的速度极快，不会随着 key 的增加而变慢；
2. 需要占用大量的内存，内存浪费多。
   牢记的第一条就是 dict 的 key 必须是不可变对象

```python
>>> d = {'Michael': 95, 'Bob': 75, 'Tracy': 85}
>>> d['Michael']
95
>>> 'Thomas' in d
False
>>> d.pop('Bob')
75
>>> d
{'Michael': 95, 'Tracy': 85}
```

| 方法                  | 作用                                                                | 示例                                                                          |
| --------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `keys()`            | 返回所有 Key 的可迭代对象（视图）                                   | `list(d.keys())` → `['fruits']`                                        |
| `values()`          | 返回所有 Value 的可迭代对象（视图）                                 | `list(d.values())` → `[['apple']]`                                     |
| `items()`           | 返回所有 (Key, Value) 键值对的可迭代对象（视图）                    | `list(d.items())` → `[('fruits', ['apple'])]`                          |
| `get(key, default)` | 访问 Key，不存在则返回指定 default（**不触发默认值**）        | `d.get("fruits", [])` → `['apple']`；`d.get("test", [])` → `[]` |
| `pop(key, default)` | 删除并返回 Key 对应的 Value，不存在则返回 default（不触发默认值）   | `d.pop("fruits")` → `['apple']`；`d.pop("test", -1)` → `-1`     |
| `popitem()`         | 随机删除并返回一个键值对（3.7+ 按插入顺序删最后一个），空字典抛异常 | `d.popitem()` → ('fruits', ['apple'])                                     |
| `update()`          | 批量更新键值对（可传 dict、可迭代对象）                             | `d.update({"a":1, "b":2})` 或 `d.update([("a",1), ("b",2)])`            |
| `clear()`           | 清空所有键值对（保留 default_factory）                              | `d.clear()`；print(d) → `defaultdict(list, {})`                         |
| `copy()`            | 浅拷贝生成新的 defaultdict（保留 default_factory）                  | `d2 = d.copy()`；d2.default_factory → `list`                            |
| `setdefault()`      | 若 Key 不存在则赋值默认值，返回 Value（与默认值逻辑不冲突）         | `d.setdefault("test", [1])` → 不存在则设为 [1]，存在则返回原值            |

#### 集合 set

set 和 dict 类似，也是一组 key 的集合，但不存储 value。无序且元素唯一，用于去重和集合运算。

```python
>>> s = {1, 1, 2, 2, 3, 3}
>>> s
{1, 2, 3}
>>> s.add(4)
>>> s
{1, 2, 3, 4}
>>> s.add(4)
>>> s
{1, 2, 3, 4}
>>> s.remove(4)
>>> s
{1, 2, 3}
```

集合常用操作：

| 方法/语法 | 作用 | 示例 |
|---|---|---|
| `x in s` / `x not in s` | 判断元素是否在集合中，平均 O(1) | `1 in {1, 2, 3}` → `True` |
| `s.add(x)` | 添加单个元素，已存在则无效果 | `{1, 2}.add(3)` → `{1, 2, 3}` |
| `s.update(iter)` | 批量添加可迭代对象元素，自动去重 | `s.update([3, 4, 4])` |
| `s.remove(x)` / `s.discard(x)` | 删除元素；`remove` 不存在时抛 `KeyError`，`discard` 忽略 | `s.discard(3)` |
| `s.intersection(s2)` / `s & s2` | 交集，两边都有的元素 | `{1,2,3} & {2,3,4}` → `{2, 3}` |
| `s.union(s2)` | 并集，所有不重复元素 | `{1,2}.union({2,3})` → `{1, 2, 3}` |
| `s.difference(s2)` / `s - s2` | 差集，只在 `s` 里的元素 | `{1,2,3} - {2,3}` → `{1}` |
| `set(iter)` | 可迭代对象转集合并去重 | `set([1, 2, 2, 3])` → `{1, 2, 3}` |
| `s.clear()` | 清空集合 | `s.clear()` → `set()` |
| `s.copy()` | 浅拷贝生成新集合 | `s2 = s.copy()` |

集合并集也可以用 `|` 运算符，交集用 `&`，差集用 `-`，对称差集用 `^`。`frozenset` 是不可变版本，可以作为 `dict` 的键或放进 `set`。

### 条件判断

```python
age = 18
if age >= 18:
    print('adult')
elif age >= 6:
    print('teenager')
else:
    print('kid')

x = 1 if age >= 18 else 0   # 条件表达式（三元运算）
```

`elif` 是 `else if` 的缩写。Python 用缩进表示代码块，同一代码块缩进必须一致，约定用 4 个空格，不要混用 Tab。

### 模式匹配

Python 3.10+ 提供 `match` / `case` 结构化模式匹配，适合按数据形状解构，比一长串 `if/elif` 清晰：

```python
def describe(command):
    match command.split():
        case ['quit']:
            return '退出'
        case ['open', filename]:
            return f'打开 {filename}'
        case ['copy', src, dst]:
            return f'从 {src} 复制到 {dst}'
        case _:
            return '未知命令'
```

`case _` 是兜底分支；`_` 也可以用来忽略不需要的值：

```python
match point:
    case (0, 0):
        print('原点')
    case (x, 0) | (0, x):
        print(f'坐标轴上: {x}')
    case (x, y) if x == y:
        print(f'对角线: {x}')
    case {'action': 'move', 'x': x, 'y': y}:
        print(f'收到消息: {x}, {y}')
```

### 循环

`for` 遍历可迭代对象，`while` 按条件循环：

```python
fruits = ['apple', 'banana', 'cherry']
for fruit in fruits:
    print(fruit)

for i in range(1, 5):      # 1, 2, 3, 4；range(start, stop[, step]) 左闭右开
    print(i)

total = 0
n = 1
while n <= 100:
    total += n
    n += 1
print(total)
```

`break` 跳出整个循环，`continue` 跳过本次循环进入下一次；循环可以带 `else`，只有循环正常结束（没被 `break` 打断）时才执行：

```python
for n in range(2, 10):
    for x in range(2, n):
        if n % x == 0:
            print(n, '不是素数')
            break
    else:
        print(n, '是素数')
```

遍历字典、列表时常用 `enumerate()` 同时拿下标和值，`zip()` 并行遍历多个序列（长度不等时以最短的为准）；只需要重复固定次数、用不到循环变量时写 `for _ in range(n):`。

```python
names = ['Alice', 'Bob']
scores = [90, 85]
for i, (name, score) in enumerate(zip(names, scores), start=1):
    print(i, name, score)
```

## 函数

### 调用函数

Python 内置了很多函数，如 `abs()`、`max()`、`min()`、`sum()`、`len()`、`int()`、`str()`。调用时参数个数或类型不对会抛 `TypeError`，可以随时用 `help(abs)` 查看用法。

### 定义函数

```python
def my_abs(x):
    if x < 0:
        return -x
    return x

print(my_abs(-5))
```

- 函数用 `return` 返回结果；没有 `return` 或只写 `return` 时返回 `None`。
- `return a, b` 实际返回一个元组 `(a, b)`，可以用 `x, y = f()` 解包。
- 暂时不写实现的函数用 `pass` 占位。
- 函数体第一行的字符串是文档注释，`help(func)` 和 `func.__doc__` 能读到。
- 类型注解只起提示作用，运行时不强制检查：

```python
def add(a: int, b: int) -> int:
    """返回两个数的和。"""
    return a + b

print(add.__annotations__)
```

### 函数的参数

按声明顺序分类：位置参数、默认参数、可变参数、关键字参数、命名关键字参数。

```python
def f1(a, b):
    pass

def f2(a, b=2):          # 默认参数：必须写在非默认参数之后
    pass

def f3(*args):           # 可变参数：args 是 tuple
    return sum(args)

def f4(**kw):            # 关键字参数：kw 是 dict
    return kw

def f5(a, *, sep):       # * 后面的只能是关键字参数
    return a, sep

def f6(a, /, b, *, c):   # 3.8+：/ 前面的只能是位置参数
    return a, b, c
```

调用例子：

```python
f2(1)              # b 用默认值 2
f2(1, 3)           # 位置参数按顺序传
f2(a=1, b=3)       # 关键字参数按名字传
f3(1, 2, 3)        # args = (1, 2, 3)
f3(*[1, 2, 3])     # 用 * 把列表/元组拆成位置参数
f4(x=1, y=2)       # kw = {'x': 1, 'y': 2}
f4(**{'x': 1})     # 用 ** 把字典拆成关键字参数
f5(1, sep=',')     # f5(1, ',') 会报 TypeError
```

**默认参数不要写可变对象**：

```python
def bad(x=[]):       # 默认值只在函数定义时求值一次，多次调用共享同一个列表
    x.append(1)
    return x

print(bad(), bad())  # [1, 1] [1, 1]

def good(x=None):    # 用 None 占位，调用时再创建
    if x is None:
        x = []
    x.append(1)
    return x
```

参数组合的顺序是：必选参数 → 默认参数 → `*args` → 命名关键字参数 → `**kw`。

### 递归函数

函数内部调用自己，必须有终止条件，否则会抛出 `RecursionError`（默认递归深度上限约 1000）：

```python
def fact(n):
    if n == 1:
        return 1
    return n * fact(n - 1)

print(fact(5))   # 120

def fib(n):
    if n <= 2:
        return 1
    return fib(n - 1) + fib(n - 2)
```

递归直观，但 `fib(40)` 这类写法有大量重复计算；工程里可以缓存结果 `functools.cache`（3.9+，等价于 `lru_cache(maxsize=None)`）或改成循环。

## 高级特性

### 切片 slice

对列表和元组都可以进行切片取元素

```python
>>> L = list(range(100))
>>> L
[0, 1, 2, 3, ..., 99]
>>> L[:10]
[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
>>> L[10:20]
[10, 11, 12, 13, 14, 15, 16, 17, 18, 19]
>>> L[::5]
[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]
>>> L[:]
[0, 1, 2, 3, ..., 99]
# 二维数组切片（需要 numpy）
import numpy as np
a = np.arange(20).reshape(-1, 10)
print(f"a = \n{a}")
# access 5 consecutive elements (start:stop:step)
print("a[0, 2:7:1] = ", a[0, 2:7:1], ", a[0, 2:7:1].shape =", a[0, 2:7:1].shape, "a 1-D array")
```

### 迭代 Iteration

如果给定一个 `list`或 `tuple`，我们可以通过 `for`循环来遍历这个 `list`或 `tuple`，这种遍历我们称为迭代（Iteration）
在 python 中只要是可迭代对象，无论有无下标，都可以迭代，比如 `dict`就可以迭代，但是每次迭代的顺序不一样。

如何判断一个对象是可迭代对象呢？方法是通过 `collections.abc`模块的 `Iterable`类型判断：

```python
>>> from collections.abc import Iterable
>>> isinstance('abc', Iterable) # str是否可迭代
True
>>> isinstance([1,2,3], Iterable) # list是否可迭代
True
>>> isinstance(123, Iterable) # 整数是否可迭代
False
```

#### enumerate

Python 内置的 `enumerate`函数可以把一个 `list`变成索引-元素对，这样就可以在 `for`循环中同时迭代索引和元素本身：

```python
>>> for i, value in enumerate(['A', 'B', 'C']):
...     print(i, value)
...
0 A
1 B
2 C
```

### 列表生成式 List Comprehensions

for 前面的部分是表达式，for 后面是筛选条件。

```python
>>> [x * x for x in range(1, 11)]
[1, 4, 9, 16, 25, 36, 49, 64, 81, 100]
>>> [x for x in range(1, 11) if x % 2 == 0]
[2, 4, 6, 8, 10]
>>> import os # 导入os模块，模块的概念后面讲到
>>> [d for d in os.listdir('.')] # os.listdir可以列出文件和目录
['.emacs.d', '.ssh', '.Trash', 'Adlm', 'Applications', 'Desktop', 'Documents', 'Downloads', 'Library', 'Movies', 'Music', 'Pictures', 'Public', 'VirtualBox VMs', 'Workspace', 'XCode']
>>> d = {'x': 'A', 'y': 'B', 'z': 'C' }
>>> [k + '=' + v for k, v in d.items()]
['y=B', 'x=A', 'z=C']
```

### 生成器 generator

如果列表元素可以按照某种算法推算出来，那我们是否可以在循环的过程中不断推算出后续的元素呢？这样就不必创建完整的 list，从而节省大量的空间。
只要把一个列表生成式的 `[]`改成 `()`，就创建了一个 generator。generator 本质是一个封装的函数，用于生成列表的各个元素。

```python
>>> L = [x * x for x in range(10)]
>>> L
[0, 1, 4, 9, 16, 25, 36, 49, 64, 81]
>>> g = (x * x for x in range(10))
>>> g
<generator object <genexpr> at 0x1022ef630>
```

如果一个函数定义中包含 `yield`关键字，那么这个函数就不再是一个普通函数，而是一个 generator 函数，调用一个 generator 函数将返回一个 generator：

```python
def fib(max):
    n, a, b = 0, 0, 1
    while n < max:
        yield b
        a, b = b, a + b
        n = n + 1
    return 'done'
```

### 迭代器 Iterator

**可以理解为递推表达式！**
生成器都是 `Iterator`对象，但 `list`、`dict`、`str`虽然是 `Iterable`，却不是 `Iterator`。
Python 的 `Iterator`对象表示的是一个数据流，`Iterator`对象可以被 `next()`函数调用并不断返回下一个数据，直到没有数据时抛出 `StopIteration`错误。可以把这个数据流看做是一个有序序列，但我们却不能提前知道序列的长度，只能不断通过 `next()`函数实现按需计算下一个数据，所以 `Iterator`的计算是惰性的，只有在需要返回下一个数据时它才会计算，因此 `Iterator`甚至可以表示一个无限大的数据流，例如全体自然数。而使用 list 是永远不可能存储全体自然数的。

```python
from itertools import accumulate
nums = [1, 2, 3, 4, 5]
# 生成前缀和迭代器（无初始值，长度和原列表一致）
prefix_sums = accumulate(nums)
# 转成列表查看结果（迭代器需转列表/循环才能获取元素）
print(list(prefix_sums))  # 输出：[1, 3, 6, 10, 15]
```

## 函数式编程

### 高阶函数

函数本身也可以赋值给变量，即：变量可以指向函数。
函数名其实就是指向函数的变量！对于 `abs()`这个函数，完全可以把函数名 `abs`看成变量，它指向一个可以计算绝对值的函数！

```python
>>> f = abs
>>> f(-10)
10

def lazy_sum(*args):
    def sum():
        ax = 0
        for n in args:
            ax = ax + n
        return ax
    return sum
>>> f = lazy_sum(1, 3, 5, 7, 9)
>>> f
<function lazy_sum.<locals>.sum at 0x101c6ed90>
>>> f()
25
```

高阶函数，就是让函数的参数能够接收别的函数。

### 返回函数与闭包

函数也可以作为结果值返回；内层函数引用了外层函数的局部变量，就形成闭包：

```python
def count():
    fs = []
    for i in range(1, 4):
        def f():
             return i*i
        fs.append(f)
    return fs

f1, f2, f3 = count()
>>> f1()
9
>>> f2()
9
>>> f3()
9
```

闭包，就是内层函数引用了外层函数的局部变量。函数 `f` 中引用的变量 `i` 是**闭包变量**，其值在函数 `f` 被**调用时**才会确定，而不是定义时。上面的 `f1`、`f2`、`f3` 引用的是同一个 `i`，循环结束后 `i == 3`，所以都返回 9。

要让每个函数记住当时的值，可以用默认参数把值绑定住（`def f(i=i): return i * i`），或者在外面再套一层函数。在闭包函数内部给外层变量重新赋值需要先声明 `nonlocal x`。

#### map()

```python
>>> def f(x):
...     return x * x
...
>>> r = map(f, [1, 2, 3, 4, 5, 6, 7, 8, 9])
>>> list(r)
[1, 4, 9, 16, 25, 36, 49, 64, 81]
>>> list(map(str, [1, 2, 3, 4, 5, 6, 7, 8, 9]))
['1', '2', '3', '4', '5', '6', '7', '8', '9']
```

#### reduce()

`reduce`把结果继续和序列的下一个元素做累积计算

```python
>>> def fn(x, y):
...     return x * 10 + y
...
>>> reduce(fn, [1, 3, 5, 7, 9])
13579

>>> def char2num(s):
...     digits = {'0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9}
...     return digits[s]
...
>>> reduce(fn, map(char2num, '13579'))
13579

```

#### filter()

`filter()`把传入的函数依次作用于每个元素，然后根据返回值是 `True`还是 `False`决定保留还是丢弃该元素。

```python
def not_empty(s):
    return s and s.strip()

list(filter(not_empty, ['A', '', 'B', None, 'C', '  ']))
# 结果: ['A', 'B', 'C']
```

#### sorted()

可以直接接收一个对象进行排序，还可以接收一个 `key`函数来实现自定义的排序，例如按绝对值大小排序。key 指定的函数将作用于 list 的每一个元素上，并根据 key 函数返回的结果进行排序。第三个参数 `reverse=True`，实现反向排序。

```python
>>> sorted([36, 5, -12, 9, -21], key=abs)
[5, 9, -12, -21, 36]
```

### Lambda 匿名函数

**关键字 `lambda`表示匿名函数**

```python
>>> list(map(lambda x: x * x, [1, 2, 3, 4, 5, 6, 7, 8, 9]))
[1, 4, 9, 16, 25, 36, 49, 64, 81]
def f(x):
    return x * x
```

匿名函数有个限制，就是只能有一个表达式，不用写 `return`，返回值就是该表达式的结果。
用匿名函数有个好处，因为函数没有名字，不必担心函数名冲突。此外，匿名函数也是一个函数对象，也可以把匿名函数赋值给一个变量，再利用变量来调用该函数

### 装饰器

在代码运行期间动态增加功能的方式，称之为“装饰器”（Decorator）。本质上，**decorator 就是一个返回函数的高阶函数。**

```python
def log(func):
#在`wrapper()`函数内，首先打印日志，再紧接着调用原始函数。
    def wrapper(*args, **kw):
        print('call %s():' % func.__name__)
        return func(*args, **kw)
    return wrapper

@log
def now():
	print('2024-6-1')
# 等价于now = log(now)
>>> now()
call now():
2024-6-1

```

如果 decorator 本身需要传入参数，那就需要编写一个返回 decorator 的高阶函数。
完整的 decorator：

```python
import functools

def log(func):
    @functools.wraps(func) #令 wrapper.__name__ = func.__name__
    def wrapper(*args, **kw):
        print('call %s():' % func.__name__)
        return func(*args, **kw)
    return wrapper

# 装饰器示例
import functools

def log(func):
    @functools.wraps(func)
    def wrapper(*args, **kw):
        print('begin call %s():' % func.__name__)
        result = func(*args, **kw)
        print('end call %s():' % func.__name__)
        return result
    return wrapper

@log
def now():
	print('2024-6-1')

now()
```

### 偏函数

Python 的 `functools`模块提供了很多有用的功能，其中一个就是偏函数 Partial function
**把一个函数的某些参数给固定住（也就是设置默认值），返回一个新的函数，调用这个新函数会更简单**

```python
>>> import functools
>>> int2 = functools.partial(int, base=2)
>>> int2('1010101')
85
```

## 模块

### 使用模块

自己写一个 `hello.py` 当模块用：

```python
# hello.py
"""示例模块：打印问候。"""

__author__ = 'Bob'

def greet(name):
    print(f'Hello, {name}!')

if __name__ == '__main__':
    greet('world')
```

- `import hello` 导入整个模块，调用时写 `hello.greet('Bob')`；`from hello import greet` 只导入函数；`import hello as h` 起别名。
- `if __name__ == '__main__':` 里的代码只在直接运行该文件时执行，被别的文件 `import` 时不执行。
- 模块的第一个字符串是文档注释，`hello.__doc__` 可以读到；`__author__` 是作者约定字段。
- 模块名不要和标准库重名（例如不要叫 `random.py`），否则导入时可能先找到自己的文件。

### 包

每一个包目录下面通常都会有一个 `__init__.py` 的文件：常规包需要它，命名空间包（namespace package）可以没有。
`__init__.py` 可以是空文件，也可以有 Python 代码，因为 `__init__.py` 本身就是一个模块，其模块名就是包名。

### 模块内部变量

类似 `__xxx__`这样的变量是特殊变量，可以被直接引用，但是有特殊用途，比如上面的 `__author__`，`__name__`就是特殊变量，`hello`模块定义的文档注释也可以用特殊变量 `__doc__`访问，我们自己的变量一般不要用这种变量名；

类似 `_xxx`和 `__xxx`这样的函数或变量就是非公开的（private），不应该被直接引用，比如 `_abc`，`__abc`等；

### 添加模块路径

默认情况下，Python 解释器会搜索当前目录、所有已安装的内置模块和第三方模块，搜索路径存放在 `sys`模块的 `path`变量中
如果我们要添加自己的搜索目录，有两种方法：
一是直接修改 `sys.path`，添加要搜索的目录：
第二种方法是设置环境变量 `PYTHONPATH`，该环境变量的内容会被自动添加到模块搜索路径中。设置方式与设置 Path 环境变量类似。注意只需要添加我们自己的搜索路径，Python 本身的搜索路径不受影响。

### 安装第三方模块

第三方包用 `pip` 安装（建议先激活 venv 再装）：

```bash
pip install requests
pip install requests==2.31.0        # 指定版本
pip install -r requirements.txt     # 按清单安装
pip freeze > requirements.txt       # 导出当前环境依赖
```

`pip install` 默认从 PyPI 下载；国内可配置镜像源（见[虚拟环境管理](#虚拟环境管理)的 conda 一节里的 pip 镜像命令）。

## 面向对象编程

### 类和实例

类（class）是创建实例的模板，实例（instance）是类的具体对象。`__init__` 在创建实例时自动调用，`self` 表示当前实例：

```python
class Student:
    def __init__(self, name, score):
        self.name = name          # 实例属性
        self.score = score

    def print_score(self):
        print(f'{self.name}: {self.score}')

bart = Student('Bart Simpson', 59)
print(bart.name)                 # Bart Simpson
bart.print_score()               # Bart Simpson: 59
bart.age = 12                    # 动态绑定新属性
```

类名按约定用大驼峰命名法；方法第一个参数是 `self`，但创建实例时不需要手动传 `self`。

### 面向对象三大特征

- **封装**：把数据（属性）和操作数据的方法包在类里，对外只暴露必要接口。Python 没有严格意义上的 `private`，靠单下划线约定和双下划线名字改写实现（见下文「内部变量」）。
- **继承**：子类复用父类的属性和方法，可以重写或扩展父类方法。Python 支持多继承，方法查找顺序由 MRO（Method Resolution Order，方法解析顺序）决定。
- **多态**：同一个方法调用在不同对象上表现出不同行为。Python 靠重写父类方法和鸭子类型实现，不要求多个类有共同的父类。

> 面试常问三要素的定义和实现方式；Python 侧还会追问实例/类/静态方法、`__init__` 与 `__new__`、深浅拷贝、`__eq__` 与 `__hash__`、抽象基类等。

### 实例方法、类方法与静态方法

| 类型 | 定义方式 | 第一个参数 | 能访问什么 | 调用方式 |
|---|---|---|---|---|
| 实例方法 | `def f(self)` | `self`（实例） | 实例属性、类属性 | `obj.f()` |
| 类方法 | `@classmethod def f(cls)` | `cls`（类） | 类属性，不能直接访问实例属性 | `Cls.f()` 或 `obj.f()` |
| 静态方法 | `@staticmethod def f()` | 没有 | 只能访问参数和全局名字 | `Cls.f()` 或 `obj.f()` |

```python
class Circle:
    pi = 3.14159

    def __init__(self, radius):
        self.radius = radius

    def area(self):                    # 实例方法
        return Circle.pi * self.radius * self.radius

    @classmethod
    def from_diameter(cls, diameter):  # 类方法：常作备用构造器
        return cls(diameter / 2)

    @staticmethod
    def is_valid(radius):              # 静态方法：纯工具函数
        return radius > 0
```

### `__init__` 与 `__new__`

- `__new__` 负责**创建**实例，第一个参数是类 `cls`，必须返回一个实例；如果返回的不是 `cls` 的实例，`__init__` 不会被调用。
- `__init__` 负责**初始化**已经创建的实例，第一个参数是 `self`，只能返回 `None`。
- 一般只写 `__init__`；需要控制实例创建（不可变类型子类化、单例）时才重写 `__new__`。

```python
class Singleton:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
```

### 抽象基类

`abc` 模块用于定义接口约束：带 `@abstractmethod` 的类不能直接实例化，子类必须实现所有抽象方法，否则子类同样无法实例化。Python 的抽象基类不是强制的，更多是配合 `isinstance` 检查和团队约定。

```python
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self):
        ...

class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side * self.side
```

### self 与 `__init__`

`__init__`方法的第一个参数永远是 `self`(其实也可以不命名为self，但强烈建议)，表示创建的**实例**本身，self是一个指向类实例的引用，因此，在 `__init__`方法内部，就可以把各种属性绑定到 `self`，因为 `self`就指向创建的实例本身。
有了 `__init__`方法，在创建实例的时候，必须传入与 `__init__`方法匹配的参数，但 `self`不需要传，Python 解释器自己会把实例变量传进去。
**和普通的函数相比，在类中定义的函数只有一点不同，就是第一个参数永远是实例变量 `self`，并且，调用时，不用传递该参数**。除此之外，类的方法和普通函数没有什么区别。

### 内部变量

在 Python 中，实例的变量名如果以 `__`开头，就变成了一个私有变量（private），只有内部可以访问，外部不能访问。
一个下划线开头的实例变量名，比如 `_name`，这样的实例变量外部是可以访问的，但是，按照约定俗成的规定，当你看到这样的变量时，意思就是，“虽然我可以被访问，但是，请把我视为私有变量，不要随意访问。
变量名类似 `__xxx__`的，也就是以双下划线开头，并且以双下划线结尾的，是特殊变量，特殊变量是可以直接访问的，不是 private 变量，所以，不能用 `__name__`、`__score__`这样的变量名。
**不能直接访问 `__name`是因为 Python 解释器对外把 `__name`变量改成了 `_Student__name`，所以，仍然可以通过 `_Student__name`来访问 `__name`变量。**

### 继承和多态

继承的写法：

```python
class Animal(object):
    def run(self):
        print('Animal is running...')
class Dog(Animal):
    pass
```

多态的作用：调用方只管调用，不管细节，而当我们新增一种 Animal 的子类时，只要确保 run()方法编写正确，不用管原来的代码是如何调用的。这就是著名的“开闭”原则：
对扩展开放：允许新增 Animal 子类；
对修改封闭：不需要修改依赖 Animal 类型的 run_twice()等函数。

#### 动态类型与鸭子类型

对于静态语言（例如 Java）来说，如果需要传入 `Animal`类型，则传入的对象必须是 `Animal`类型或者它的子类，否则，将无法调用 `run()`方法。
对于 Python 这样的动态语言来说，则不一定需要传入 `Animal`类型。我们只需要保证传入的对象有一个 `run()`方法就可以了。这就是动态语言的“鸭子类型”，它并不要求严格的继承体系，一个对象只要“看起来像鸭子，走起路来像鸭子”，那它就可以被看做是鸭子。
例如迭代器只需实现 `__iter__`和 `__next__`方法，无需继承 `Iterator`类即可被识别为迭代器

### 获取对象信息

#### 获取类型信息

`type()`函数

```python
>>> type(123)
<class 'int'>
>>> type('str')
<class 'str'>
>>> type(None)
<type(None) 'NoneType'>
>>> type(abs)
<class 'builtin_function_or_method'>
>>> type(a)
<class '__main__.Animal'>
```

`isinstance()`函数

```python
>>> a = Animal()
>>> d = Dog()
>>> h = Husky()
>>> isinstance(h, Husky)
True
>>> isinstance(h, Dog)
True
```

**总是优先使用 `isinstance()`判断类型，可以将指定类型及其子类“一网打尽”。**

#### 获得对象的所有属性和方法

`dir()`函数，它返回一个包含字符串的 list，比如，获得一个 str 对象的所有属性和方法。
`getattr()`、`setattr()`以及 `hasattr()`，可以直接操作一个对象的状态

```python
>>> dir('ABC')
['__add__', '__class__',..., '__subclasshook__', 'capitalize', 'casefold',..., 'zfill']
>>> class MyObject(object):
...     def __init__(self):
...         self.x = 9
...     def power(self):
...         return self.x * self.x
...
>>> obj = MyObject()
>>> hasattr(obj, 'x') # 有属性'x'吗？
True
>>> obj.x
9
>>> hasattr(obj, 'y') # 有属性'y'吗？
False
>>> setattr(obj, 'y', 19) # 设置一个属性'y'
>>> hasattr(obj, 'y') # 有属性'y'吗？
True
>>> getattr(obj, 'y') # 获取属性'y'
19
>>> obj.y # 获取属性'y'
19
>>> hasattr(obj, 'power') # 有属性'power'吗？
True
>>> getattr(obj, 'power') # 获取属性'power'
<bound method MyObject.power of <__main__.MyObject object at 0x10077a6a0>>
>>> fn = getattr(obj, 'power') # 获取属性'power'并赋值到变量fn
>>> fn # fn指向obj.power
<bound method MyObject.power of <__main__.MyObject object at 0x10077a6a0>>
>>> fn() # 调用fn()与调用obj.power()是一样的
81
```

### 实例属性和类属性

**由于 Python 是动态语言，根据类创建的实例可以任意绑定属性。**

```python
class Student(object):
    def __init__(self, name):
        self.name = name

s = Student('Bob')
s.score = 90
```

如果 `Student`类本身需要绑定一个属性呢？可以直接在 class 中定义属性，这种属性是类属性，归 `Student`类所有

```python
class Student(object):
    name = 'Student'
```

## 面向对象高级特性

### 定制类

#### `__slots__`

只允许对 Student 实例添加 `name`和 `age`属性。为了达到限制的目的，Python 允许在定义 `class`的时候，定义一个特殊的 `__slots__`变量，来限制该 `class`实例能添加的属性：

```python
class Student(object):
    __slots__ = ('name', 'age') # 用tuple定义允许绑定的属性名称
>>> s = Student() # 创建新的实例
>>> s.score = 99 # 绑定属性'score'
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
AttributeError: 'Student' object has no attribute 'score'
```

Python 中，每个类的实例默认会创建一个 `__dict__` 属性（字典），用于存储实例的动态属性（比如 `self.name = "xxx"`）。字典的特点是：

1. **动态性**：可以随时添加 / 删除属性（比如 `obj.age = 18` 是往 `__dict__` 里插键值对）；
2. **哈希表实现**：字典底层是哈希表，访问 / 插入需要计算哈希、处理哈希冲突、动态扩容等；
3. **内存冗余**：即使实例只有 2-3 个属性，`__dict__` 也会预分配大量空槽位（默认初始容量 8），且字典本身有额外的元数据开销（比如哈希表指针、大小记录等）。
   当你在类中定义 `__slots__ = ('name', 'age')` 时，Python 会做两件核心事：
4. **禁用 `__dict__`**：实例不再创建动态字典（除非 `__slots__` 显式包含 `'__dict__'`）；
5. **固定属性存储**：为实例分配一个**固定长度的数组**（而非哈希表），数组的每个索引对应 `__slots__` 中的一个属性名（比如索引 0 对应 `name`，索引 1 对应 `age`）。
   此时属性访问的逻辑完全变了：

- **无 `__slots__`**：`obj.name` → 计算 `'name'` 的哈希 → 查 `__dict__` 哈希表 → 返回值（多步哈希运算 + 冲突处理）；
- **有 `__slots__`**：`obj.name` → 直接通过预定义的索引（比如 0）访问数组 → 返回值（一步内存偏移，接近 C 语言的结构体访问）。

#### `__str__` 与 `__repr__`

```python
>>> class Student(object):
...     def __init__(self, name):
...         self.name = name
...     def __str__(self):
...         return 'Student object (name: %s)' % self.name
...
>>> print(Student('Michael'))
Student object (name: Michael)
```

`__str__` 面向终端用户，`print()` 和 `str()` 调用它；`__repr__` 面向开发调试，交互式环境直接敲对象、`repr()` 以及容器里打印元素时调用它。只定义了 `__str__` 时，直接查看对象仍会显示 `<__main__.Student object at ...>`；通常两个都写，或者用 `__repr__ = __str__` 简化。

#### `__iter__`

如果一个类想被用于 `for ... in`循环，类似 list 或 tuple 那样，就必须实现一个 `__iter__()`方法，该方法返回一个迭代对象，然后，Python 的 for 循环就会不断调用该迭代对象的 `__next__()`方法拿到循环的下一个值，直到遇到 `StopIteration`错误时退出循环。

#### `__getitem__` 与 `__setitem__`

比较多需要实现的。

#### `__getattr__`

正常情况下，当我们调用类的方法或属性时，如果不存在，就会报错。
要避免这个错误，除了可以加上一个 `score`属性外，Python 还有另一个机制，那就是写一个 `__getattr__()`方法，动态返回一个属性。

```python
class Student(object):
    def __init__(self):
        self.name = 'Michael'

    def __getattr__(self, attr):
        if attr=='score':
            return 99
```

完全动态调用的特性的作用就是，可以针对完全动态的情况作调用。
如果要写 SDK，给每个 URL（Uniform Resource Locator，统一资源定位符）对应的 API（Application Programming Interface，应用程序编程接口）都写一个方法，那得累死，而且，API 一旦改动，SDK 也要改。
利用完全动态的 `__getattr__`，我们可以写出一个链式调用：

```python
class Chain(object):
    def __init__(self, path=''):
        self._path = path

    def __getattr__(self, path):
        return Chain('%s/%s' % (self._path, path))

    def __str__(self):
        return self._path

    __repr__ = __str__

>>> Chain().status.user.timeline.list
'/status/user/timeline/list'
```

#### `__call__`

使得能够直接调用实例。

```python
class Student(object):
    def __init__(self, name):
        self.name = name

    def __call__(self):
        print('My name is %s.' % self.name)
>>> s = Student('Michael')
>>> s() # self参数不要传入
My name is Michael.
```

### 属性封装与装饰器

使用@property 和@\*.setter 管理属性访问，替代 C 的 getter/setter 函数

```python
class Student(object):
    @property
    def birth(self):
        return self._birth

    @birth.setter
    def birth(self, value):
        self._birth = value

    @property
    def age(self):
        return 2015 - self._birth
```

上面的 `birth`是可读写属性，而 `age`就是一个*只读*属性。

### 继承初始化顺序与 super()

子类实例化时，先调用父类的 `__init__`，再执行子类自己的初始化；多继承时按 MRO 顺序调用。常见写法是在子类 `__init__` 中显式调用 `super().__init__(...)`，避免父类属性没有初始化：

```python
class Animal:
    def __init__(self, name):
        self.name = name

class Dog(Animal):
    def __init__(self, name, breed):
        super().__init__(name)
        self.breed = breed
```

### 多重继承与 MRO

Python 支持多继承

```python
class Runnable(object):
    def run(self):
        print('Running...')

class Flyable(object):
    def fly(self):
        print('Flying...')
class Dog(Mammal, Runnable):
    pass
```

通过方法解析顺序（MRO）解决冲突。super()函数调用父类方法。

### 深拷贝与浅拷贝

- **赋值**：`b = a` 只是新增引用，两个名字指向同一个对象，改一个另一个也会变。
- **浅拷贝**：`copy.copy(a)`、`a.copy()` 或 `a[:]`，创建新对象，但内部嵌套的可变对象仍然共享。
- **深拷贝**：`copy.deepcopy(a)`，递归复制所有层级的对象，两个对象完全独立。

```python
import copy

a = [[1, 2], [3]]
b = copy.copy(a)
c = copy.deepcopy(a)

a[0].append(9)
print(b)   # [[1, 2, 9], [3]]：内层列表仍共享
print(c)   # [[1, 2], [3]]：内层列表也复制了
```

### `__eq__` 与 `__hash__`

- 默认 `==` 比较两个对象是否是同一个对象（等价于 `is`）；重写 `__eq__` 后按业务字段比较。
- 重写 `__eq__` 会同时把 `__hash__` 置为 `None`，对象变为不可哈希，不能放进 `set` 或作为 `dict` 的键；需要可哈希时要同时重写 `__hash__`。
- 相等的对象必须有相同的哈希值：参与 `__eq__` 的字段也要参与 `__hash__`；对象作为字典键或集合元素后，不要修改这些字段。

```python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __eq__(self, other):
        return isinstance(other, Point) and (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))
```

### 枚举类

Python 提供了 `Enum`类。

```python
from enum import Enum

Month = Enum('Month', ('Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'))
from enum import Enum, unique

@unique # 检查保证没有重复值。
class Weekday(Enum):
    Sun = 0 # Sun的value被设定为0
    Mon = 1
    Tue = 2
    Wed = 3
    Thu = 4
    Fri = 5
    Sat = 6
```

### 元类

动态语言和静态语言最大的不同，就是函数和类的定义，不是编译时定义的，而是运行时动态创建的。
`type()`函数既可以返回一个对象的类型，又可以创建出新的类型。
要创建一个 class 对象，`type()`函数依次传入 3 个参数：

1. class 的名称；
2. 继承的父类集合，注意 Python 支持多重继承，如果只有一个父类，别忘了 tuple 的单元素写法；
3. class 的方法名称与函数绑定，这里我们把函数 `fn`绑定到方法名 `hello`上。

```python
>>> def fn(self, name='world'): # 先定义函数
...     print('Hello, %s.' % name)
...
>>> Hello = type('Hello', (object,), dict(hello=fn)) # 创建Hello class
>>> h = Hello()
>>> h.hello()
Hello, world.
>>> print(type(Hello))
<class 'type'>
>>> print(type(h))
<class '__main__.Hello'>
```

除了使用 `type()`动态创建类以外，要控制类的创建行为，还可以使用 metaclass。

## 错误处理

Python 用异常处理错误。异常沿调用栈向上冒泡，直到被 `except` 捕获；没人捕获就打印 traceback 并终止当前线程。

### try/except/finally

```python
try:
    result = 10 / 0
except ZeroDivisionError as e:
    print('除零:', e)
else:
    print('没异常时执行:', result)
finally:
    print('无论有没有异常都会执行')
```

- 只捕获预期的具体异常；裸 `except:` 会连 `KeyboardInterrupt`、内存错误一起吞掉，排查时很难受。
- 多个 `except` 从上到下匹配，子类写在父类前面。
- `else` 在没有异常时执行；`finally` 总会执行，适合释放资源。
- 本层不知道怎么处理时就不要捕获，让异常继续向上抛。

打印异常和调用栈：

```python
import traceback

try:
    int('abc')
except ValueError as e:
    print('出错了:', e)
    traceback.print_exc()
```

### 异常层级与常见异常

所有内置异常都继承自 `BaseException`，业务代码通常只关心它下面的 `Exception`。

| 异常 | 触发场景 |
|---|---|
| `ZeroDivisionError` | 除数为 0 |
| `TypeError` | 类型不匹配，如 `1 + '2'` |
| `ValueError` | 类型对但值不合法，如 `int('abc')` |
| `KeyError` / `IndexError` | 字典键不存在 / 序列下标越界 |
| `AttributeError` | 对象没有这个属性或方法 |
| `FileNotFoundError` | 打开的文件不存在 |
| `ImportError` / `ModuleNotFoundError` | 导入模块失败 |
| `AssertionError` | `assert` 断言失败 |

### raise、异常链与自定义异常

- `raise ValueError('bad value')` 主动抛出异常。
- 在 `except` 里抛出另一个异常时，原异常会挂在新异常的 `__context__` 上；用 `raise NewError(...) from err` 显式指定原因（`__cause__`），traceback 会显示 `The above exception was the direct cause...`。
- 自定义异常一般继承 `Exception`，调用方可以按类型精确捕获。

```python
class AppError(Exception):
    """业务异常基类。"""

class OrderNotFound(AppError):
    def __init__(self, order_id):
        super().__init__(f'订单不存在: {order_id}')
        self.order_id = order_id

try:
    try:
        raise KeyError('db row')
    except KeyError as err:
        raise OrderNotFound(42) from err
except AppError as err:
    print(type(err).__name__, err, '原因:', repr(err.__cause__))
```

### 记录异常

用 `logging.exception()` 在 `except` 块里记录完整 traceback；它比 `print(e)` 多带文件、行号和调用栈，也可以直接搜日志里的错误。

```python
import logging

try:
    1 / 0
except ZeroDivisionError:
    logging.exception('计算失败')
```

### with 与上下文管理器

`with` 用来管理“进入时必须建立、离开时必须释放”的资源：文件、锁、数据库事务、网络连接、临时目录。效果等价于 `try/finally`，但清理逻辑封装在对象里，调用方不会忘记。

```python
try:
    f = open('data.txt', encoding='utf-8')
    try:
        data = f.read()
    finally:
        f.close()
except OSError as e:
    print('打开失败:', e)

with open('data.txt', encoding='utf-8') as f:
    data = f.read()          # 离开 with 块时自动 f.close()，异常时也会关闭
```

#### 上下文管理器协议

`with expr as name:` 的执行过程：

1. 求值 `expr`，调用它的 `__enter__()`，返回值绑定给 `name`（不写 `as name` 就丢弃返回值）。
2. 执行 `with` 体。
3. 无论正常结束、`return`、`break`、`continue`，还是抛出异常，都调用 `__exit__(exc_type, exc_val, exc_tb)`。

- 正常退出时三个异常参数都是 `None`。
- 异常退出时 `exc_type`、`exc_val`、`exc_tb` 分别是异常类型、异常对象和 traceback。
- `__exit__` 返回真值会**吞掉异常**，返回 `None` 或 `False` 则继续抛出。除非明确要静默某个异常，否则不要返回 `True`。

自己写一个上下文管理器：

```python
from time import perf_counter

class Timer:
    def __enter__(self):
        self.start = perf_counter()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.elapsed = perf_counter() - self.start
        print(f'耗时 {self.elapsed:.4f}s')
        return False

with Timer() as t:
    sum(range(1_000_000))
print(t.elapsed)
```

`__enter__` 返回 `self` 只是惯例；也可以返回别的对象，例如文件对象返回自己。

#### 多个上下文管理器

`with A() as a, B() as b:` 按从左到右的顺序进入，按相反顺序退出；任何一步（包括 `B()` 构造或 `B.__enter__`）抛异常，已经进入的上下文管理器都会执行 `__exit__`。Python 3.10+ 允许加括号跨多行：

```python
with (
    open('source.txt', encoding='utf-8') as src,
    open('target.txt', 'w', encoding='utf-8') as dst,
):
    dst.write(src.read())
```

#### contextlib：不用写类也能造上下文管理器

`contextlib.contextmanager` 把生成器函数变成上下文管理器：`yield` 之前是进入逻辑，`yield` 的值绑定给 `as`，`yield` 之后是退出逻辑；用 `try/finally` 包住 `yield` 才能保证异常时也清理。

```python
from contextlib import contextmanager

@contextmanager
def tag(name):
    print(f'<{name}>')
    try:
        yield name
    finally:
        print(f'</{name}>')

with tag('p') as t:
    print('hello', t)
```

常用工具：

| 工具 | 作用 |
|---|---|
| `closing(obj)` | 退出时调用 `obj.close()`，适合不是上下文管理器的可关闭对象 |
| `suppress(*exceptions)` | 忽略指定异常，比空 `except` 更精确 |
| `redirect_stdout(stream)` / `redirect_stderr(stream)` | 临时重定向输出 |
| `ExitStack()` | 动态管理任意多个上下文管理器；`enter_context(cm)` 注册，退出时按后进先出逐个退出 |

```python
from contextlib import ExitStack

with ExitStack() as stack:
    files = [stack.enter_context(open(name, encoding='utf-8')) for name in ['a.txt', 'b.txt']]
    contents = [f.read() for f in files]
```

#### async with

异步上下文管理器实现 `__aenter__` / `__aexit__`，在进入和退出时 `await`；`async with` 只能写在 `async def` 里。常见于 `aiohttp.ClientSession`、`asyncio.Lock` 和异步数据库连接。

```python
async def fetch(url):
    async with aiohttp.ClientSession() as session:
        async with session.get(url) as resp:
            return await resp.text()
```

#### 常见坑

- `sqlite3.Connection` 实现了上下文管理器，但 `with conn:` 是**事务上下文**：正常退出提交、异常退出回滚，**不关闭连接**；连接要显式 `conn.close()`，或者用 `contextlib.closing(conn)`。
- `threading.Lock` 的 `__enter__` 返回 `acquire()` 的结果（`True`），所以 `with lock as x:` 的 `x` 是 `True`，通常直接写 `with lock:`；它在 `__exit__` 里释放锁。
- 文件对象、`socket`、`mmap.mmap` 的 `__exit__` 会关闭资源；但 `with` 不会自动完成业务逻辑（比如提交事务、回滚），要看对象的 `__exit__` 到底实现了什么。
- `@contextmanager` 装饰的生成器必须在 `try/finally` 里 `yield`，否则 `with` 体内的异常会让清理代码跳过。

## 调试

### print()

### assert

凡是用 `print()`来辅助查看的地方，都可以用断言（assert）来替代

```python
def foo(s):
    n = int(s)
    assert n != 0, 'n is zero!'
    return 10 / n

def main():
    foo('0')
```

`assert`的意思是，表达式 `n != 0`应该是 `True`，否则，根据程序运行的逻辑，后面的代码肯定会出错。如果断言失败，`assert`语句本身就会抛出 `AssertionError`。
启动 Python 解释器时可以用 `-O`参数来关闭 `assert`

```shell
 python -O err.py
```

### logging

`print` 只适合临时观察；正式代码里用 `logging`，可以按级别过滤、带时间戳和模块名，还能在 `except` 块里用 `logging.exception()` 记下完整 traceback。

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s %(levelname)s %(name)s: %(message)s',
)
logging.info('n=%d', 0)        # 用占位符延迟拼字符串，级别不够时不会白做格式化
logging.warning('something may be wrong')
```

### pdb

启动 Python 的调试器 pdb，让程序以单步方式运行，可以随时查看运行状态。

```python
# err.py
s = '0'
n = int(s)
print(10 / n)
$ python -m pdb err.py
> /Users/michael/Github/learn-python3/samples/debug/err.py(2)<module>()
-> s = '0'
```

以参数 `-m pdb`启动后，pdb 定位到下一步要执行的代码 `-> s = '0'`。输入命令 `l`来查看代码,
输入命令 `n`可以单步执行代码，任何时候都可以输入命令 `p 变量名`来查看变量。输入命令 `q`结束调试，退出程序。

```shell
(Pdb) l
  1     # err.py
  2  -> s = '0'
  3     n = int(s)
  4     print(10 / n)
(Pdb) n
> /Users/michael/Github/learn-python3/samples/debug/err.py(3)<module>()
-> n = int(s)
(Pdb) n
> /Users/michael/Github/learn-python3/samples/debug/err.py(4)<module>()
-> print(10 / n)
(Pdb) p s
'0'
(Pdb) p n
0
```

### pdb.set_trace

设置断点

```python
# err.py
import pdb

s = '0'
n = int(s)
pdb.set_trace() # 运行到这里会自动暂停
print(10 / n)
```

运行代码，程序会自动在 `pdb.set_trace()`暂停并进入 pdb 调试环境。
如果要比较爽地设置断点、单步执行，就需要一个支持调试功能的 IDE。

## 测试

### 单元测试

`unittest`模块，以 `test`开头的方法就是测试方法，不以 `test`开头的方法不被认为是测试方法，测试的时候不会被执行。

```python
if __name__ == '__main__':
    unittest.main()
```

```shell
$ python mydict_test.py
$ python -m unittest mydict_test
$ python -m unittest mydict_test.TestDict.test_attr
```

编写两个特殊的 `setUp()`和 `tearDown()`方法。这两个方法会分别在每调用一个测试方法的前后分别被执行。设想你的测试需要启动一个数据库，这时，就可以在 `setUp()`方法中连接数据库，在 `tearDown()`方法中关闭数据库。

### 文档测试

Python 内置的“文档测试”（doctest）模块可以直接提取注释中的代码并执行测试。

```python
# mydict2.py
class Dict(dict):
    '''
    Simple dict but also support access as x.y style.

    >>> d1 = Dict()
    >>> d1['x'] = 100
    >>> d1.x
    100
    >>> d1.y = 200
    >>> d1['y']
    200
    >>> d2 = Dict(a=1, b=2, c='3')
    >>> d2.c
    '3'
    >>> d2['empty']
    Traceback (most recent call last):
        ...
    KeyError: 'empty'
    >>> d2.empty
    Traceback (most recent call last):
        ...
    AttributeError: 'Dict' object has no attribute 'empty'
    '''
    def __init__(self, **kw):
        super(Dict, self).__init__(**kw)

    def __getattr__(self, key):
        try:
            return self[key]
        except KeyError:
            raise AttributeError(r"'Dict' object has no attribute '%s'" % key)

    def __setattr__(self, key, value):
        self[key] = value

if __name__=='__main__':
    import doctest
    doctest.testmod()

$ python mydict2.py
```

## IO（Input/Output，输入输出）编程

### 读写文件

Python 内置了读写文件的函数，用法和 C 是兼容的。默认用 UTF-8 编码。

```python
try:
    f = open('/path/to/file', 'r', encoding='utf-8')
    print(f.read())
finally:
    f.close()

# 等价写法：无论 with 体正常结束还是抛异常，离开时都会关闭文件
with open('/path/to/file', 'r', encoding='utf-8') as f:
    print(f.read())
```

`with` 的本质是上下文管理器协议（`__enter__` / `__exit__`），见[错误处理](#错误处理)里的「with 与上下文管理器」。

打开模式：`'r'` 只读、`'w'` 覆盖写、`'a'` 追加、`'x'` 独占创建、`'b'` 二进制、`'t'` 文本（默认）、`'+'` 读写。读取二进制文件：

```python
with open('/Users/michael/test.jpg', 'rb') as f:
    data = f.read()
print(data[:8])   # b'\xff\xd8\xff\xe1...'，十六进制表示的字节
```

调用 `read()` 会一次性读取文件的全部内容，如果文件有 10G，内存就爆了，所以要保险起见，可以反复调用 `read(size)` 方法，每次最多读取 size 个字节的内容。另外，调用 `readline()` 可以每次读取一行内容，调用 `readlines()` 一次读取所有内容并按行返回 `list`。写文件用 `f.write(str)`，文本模式下 `flush()` 把缓冲区刷到操作系统，`seek(0)` 把读写位置移回开头。

### StringIO 和 BytesIO

`StringIO`就是在内存中创建的 file-like Object，常用作临时缓冲。

```python
>>> from io import StringIO
>>> f = StringIO()
>>> f.write('hello')
5
>>> f.write(' ')
1
>>> f.write('world!')
6
>>> print(f.getvalue())
hello world!
>>> from io import StringIO
>>> f = StringIO('Hello!\nHi!\nGoodbye!')
>>> while True:
...     s = f.readline()
...     if s == '':
...         break
...     print(s.strip())
...
Hello!
Hi!
Goodbye!
```

操作二进制数据，需要使用 `BytesIO`

```python
>>> from io import BytesIO
>>> f = BytesIO()
>>> f.write('中文'.encode('utf-8'))
6
>>> print(f.getvalue())
b'\xe4\xb8\xad\xe6\x96\x87'
```

### 操作文件和目录

Python 内置的 `os`模块可以直接调用操作系统提供的接口函数。

```python
import os
os.name # 操作系统类型，如果是`posix`，说明系统是`Linux`、`Unix`或`macOS`，如果是`nt`，就是`Windows`系统
# os.uname() windows不支持，获取详细的系统信息
os.environ
os.path.abspath('.')
# 在某个目录下创建一个新目录，首先把新目录的完整路径表示出来。
# 把两个路径合成一个时，不要直接拼字符串，而要通过os.path.join()函数，这样可以正确处理不同操作系统的路径分隔符
os.path.join('/Users/michael', 'testdir')
# 拆分路径时，也不要直接去拆字符串，而要通过os.path.split()函数，这样可以把一个路径拆分为两部分，后一部分总是最后级别的目录或文件名
# 可以直接让你得到文件扩展名
os.path.splitext('/path/to/file.txt')
# 然后创建一个目录
os.mkdir('/Users/michael/testdir')
# 删掉一个目录:
os.rmdir('/Users/michael/testdir')
# 对文件重命名:
os.rename('test.txt', 'test.py')
# 删掉文件:
os.remove('test.py')
# 列出文件
>>> [x for x in os.listdir('.') if os.path.isfile(x) and os.path.splitext(x)[1]=='.py']
['apis.py', 'config.py', 'models.py', 'pymonitor.py', 'test_db.py', 'urls.py', 'wsgiapp.py']
```

`shutil`模块提供了 `copyfile()`的函数

### 序列化 Pickling

**把变量从内存中变成可存储或传输的过程称之为序列化，在 Python 中叫 pickling，在其他语言中也被称之为 serialization，marshalling，flattening 等**。把变量内容从序列化的对象重新读到内存里称之为反序列化，即 unpickling。
Python 提供了 `pickle`模块来实现序列化。`pickle.dumps()`方法把任意对象序列化成一个 `bytes`。
当我们要把对象从磁盘读到内存时，可以先把内容读到一个 `bytes`，然后用 `pickle.loads()`方法反序列化出对象，也可以直接用 `pickle.load()`方法从一个 `file-like Object`中直接反序列化出对象。

```python
# 序列化
import pickle

d = dict(name='Bob', age=20, score=88)
data = pickle.dumps(d)           # 对象 -> bytes

with open('dump.txt', 'wb') as f:
    pickle.dump(d, f)            # 直接写入 file-like 对象

with open('dump.txt', 'rb') as f:
    d2 = pickle.load(f)          # 从 file-like 对象读回
print(d2)
```

`pickle` 只适合在可信环境里序列化 Python 对象；不要反序列化来源不可信的数据，`pickle.loads()` 可以执行任意代码。

#### JSON（JavaScript Object Notation，JavaScript 对象表示法）

Python 内置的 `json`模块提供了非常完善的 Python 对象到 JSON 格式的转换。

```python
>>> import json
>>> d = dict(name='Bob', age=20, score=88)
>>> json.dumps(d)
'{"age": 20, "score": 88, "name": "Bob"}'
>>> json_str = '{"age": 20, "score": 88, "name": "Bob"}'
>>> json.loads(json_str)
{'age': 20, 'score': 88, 'name': 'Bob'}
```

Python 的 `dict`对象可以直接序列化为 JSON 的 `{}`，不过，很多时候，我们更喜欢用 `class`表示对象，比如定义 `Student`类，然后序列化。dumps 有许多可选参数。

```python
import json

class Student(object):
    def __init__(self, name, age, score):
        self.name = name
        self.age = age
        self.score = score

def student2dict(std):
    return {
        'name': std.name,
        'age': std.age,
        'score': std.score
    }
def dict2student(d):
    return Student(d['name'], d['age'], d['score'])
s = Student('Bob', 20, 88)
# dumps()方法不知道如何将Student实例变为一个JSON的{}对象。
# print(json.dumps(s))
print(json.dumps(s, default=student2dict))
json_str = '{"age": 20, "score": 88, "name": "Bob"}'
print(json.loads(json_str, object_hook=dict2student))
```

## 进程与线程

计算密集型任务的特点是要进行大量的计算，消耗 CPU（Central Processing Unit，中央处理器）资源，比如计算圆周率、对视频进行高清解码等等，全靠 CPU 的运算能力。这种计算密集型任务虽然也可以用多任务完成，但是任务越多，花在任务切换的时间就越多，CPU 执行任务的效率就越低，所以，要最高效地利用 CPU，计算密集型任务同时进行的数量应当等于 CPU 的核心数。

计算密集型任务由于主要消耗 CPU 资源，因此，代码运行效率至关重要。Python 这样的脚本语言运行效率很低，完全不适合计算密集型任务。对于计算密集型任务，最好用 C 语言编写。

第二种任务的类型是 IO 密集型，涉及到网络、磁盘 IO 的任务都是 IO 密集型任务，这类任务的特点是 CPU 消耗很少，任务的大部分时间都在等待 IO 操作完成（因为 IO 的速度远远低于 CPU 和内存的速度）。对于 IO 密集型任务，任务越多，CPU 效率越高，但也有一个限度。常见的大部分任务都是 IO 密集型任务，比如 Web 应用。

IO 密集型任务执行期间，99%的时间都花在 IO 上，花在 CPU 上的时间很少，因此，用运行速度极快的 C 语言替换用 Python 这样运行速度极低的脚本语言，几乎无法提升运行效率。对于 IO 密集型任务，最合适的语言就是开发效率最高（代码量最少）的语言，脚本语言是首选，C 语言开发效率最差。

如果充分利用操作系统提供的异步 IO 支持，就可以用单进程单线程模型来执行多任务，这种全新的模型称为事件驱动模型，Nginx 就是支持异步 IO 的 Web 服务器，它在单核 CPU 上采用单进程模型就可以高效地支持多任务。在多核 CPU 上，可以运行多个进程（数量与 CPU 核心数相同），充分利用多核 CPU。

### 多进程

Python 的 `os`模块封装了常见的系统调用，其中就包括 `fork`。

```python
import os

print('Process (%s) start...' % os.getpid())
# Only works on Unix/Linux/macOS:
pid = os.fork()
if pid == 0:
    print('I am child process (%s) and my parent is %s.' % (os.getpid(), os.getppid()))
else:
    print('I (%s) just created a child process (%s).' % (os.getpid(), pid))
```

windows 创建进程使用 spawn 机制。

#### multiprocessing

`multiprocessing`模块就是跨平台版本的多进程模块，提供了一个 `Process`类来代表一个进程对象。创建子进程时，只需要传入一个执行函数和函数的参数，创建一个 `Process`实例，用 `start()`方法启动。

```python
from multiprocessing import Process
import os

# 子进程要执行的代码
def run_proc(name):
    print('Run child process %s (%s)...' % (name, os.getpid()))

if __name__=='__main__':
    print('Parent process %s.' % os.getpid())
    p = Process(target=run_proc, args=('test',))
    print('Child process will start.')
    p.start()
    p.join()
    print('Child process end.')
```

#### Pool

如果要启动大量的子进程，可以用进程池的方式批量创建子进程。
对 `Pool`对象调用 `join()`方法会等待所有子进程执行完毕，调用 `join()`之前必须先调用 `close()`，调用 `close()`之后就不能继续添加新的 `Process`了。

```python
# 多进程 Pool
from multiprocessing import Pool
import os, time, random

def long_time_task(name):
    print('Run task %s (%s)...' % (name, os.getpid()))
    start = time.time()
    time.sleep(random.random() * 3)
    end = time.time()
    print('Task %s runs %0.2f seconds.' % (name, (end - start)))

if __name__=='__main__':
    print('Parent process %s.' % os.getpid())
    p = Pool(4)
    for i in range(2):
        p.apply_async(long_time_task, args=(i,))
    print('Waiting for all subprocesses done...')
    p.close()
    p.join()
    print('All subprocesses done.')
```

windows 中会遇到 AttributeError: Can't get attribute 'long_time_task' on <module '**main**' (built-in)>

#### 子进程

`subprocess`模块可以让我们非常方便地启动一个子进程，然后控制其输入和输出。

```python
# 子进程,windows中执行会遇到编码错误，因为windows默认编码不是UTF-8
import subprocess

print('$ nslookup')
p = subprocess.Popen(['nslookup'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
# 通过communicate()方法输入子进程
output, err = p.communicate(b'set q=mx\npython.org\nexit\n')
print(output.decode('utf-8'))
print('Exit code:', p.returncode)
```

#### 进程间通信

队列实现生产者与消费者

```python
from multiprocessing import Process, Queue
import os, time, random

# 写数据进程执行的代码:
def write(q):
    print('Process to write: %s' % os.getpid())
    for value in ['A', 'B', 'C']:
        print('Put %s to queue...' % value)
        q.put(value)
        time.sleep(random.random())

# 读数据进程执行的代码:
def read(q):
    print('Process to read: %s' % os.getpid())
    while True:
        value = q.get(True)
        print('Get %s from queue.' % value)

if __name__=='__main__':
    # 父进程创建Queue，并传给各个子进程：
    q = Queue()
    pw = Process(target=write, args=(q,))
    pr = Process(target=read, args=(q,))
    # 启动子进程pw，写入:
    pw.start()
    # 启动子进程pr，读取:
    pr.start()
    # 等待pw结束:
    pw.join()
    # pr进程里是死循环，无法等待其结束，只能强行终止:
    pr.terminate()
```

### 多线程

线程是操作系统直接支持的执行单元，因此，高级语言通常都内置多线程的支持，Python 也不例外，并且，Python 的线程是真正的 Posix Thread，而不是模拟出来的线程。

```python
import time, threading

# 新线程执行的代码:
def loop():
    print('thread %s is running...' % threading.current_thread().name)
    n = 0
    while n < 5:
        n = n + 1
        print('thread %s >>> %s' % (threading.current_thread().name, n))
        time.sleep(1)
    print('thread %s ended.' % threading.current_thread().name)

print('thread %s is running...' % threading.current_thread().name)
t = threading.Thread(target=loop, name='LoopThread')
t.start()
t.join()
print('thread %s ended.' % threading.current_thread().name)
```

#### Lock

```python
lock = threading.Lock()
lock.acquire()
lock.release()
```

#### ThreadLocal

`ThreadLocal` 是多线程编程中的一种特殊工具，用于解决**线程间数据隔离**问题，它的核心作用是：**为每个线程提供一个独立的变量副本**，确保线程之间不会互相干扰。在 Web 服务器中，每个请求由一个线程处理，`ThreadLocal` 可存储当前请求的用户信息，避免不同请求的用户数据混淆。

```python
import threading

local_school = threading.local()

def process_student():
    std = local_school.student
    print('Hello, %s (in %s)' % (std, threading.current_thread().name))

def process_thread(name):
    local_school.student = name
    process_student()

t1 = threading.Thread(target=process_thread, args=('Alice',), name='Thread-A')
t2 = threading.Thread(target=process_thread, args=('Bob',), name='Thread-B')
t1.start()
t2.start()
t1.join()
t2.join()
```

每个线程写入 `local_school.student` 互不覆盖，`process_student()` 读到的是本线程的那份。

#### 多核使用

Python 的线程虽然是真正的线程，但 CPython 默认构建有一个 GIL 锁：任何 Python 线程执行前必须先获得 GIL，同一时刻只有一个线程执行 Python 字节码。**GIL 从 Python 3.2 起按时间片切换**（默认 5ms，可用 `sys.setswitchinterval()` 调整），不是「每 100 条字节码」——后者是更早版本的机制。线程在 I/O 阻塞或 C 扩展主动释放 GIL 时，其他线程可以继续执行，所以多线程对 I/O 密集任务仍然有效；CPU 密集任务通常要用多进程。Python 3.13+ 还提供 free-threaded 构建（3.14 起官方支持），可以关闭 GIL，但需要 C 扩展配合并自行处理竞态。

### 进程 vs 线程

| 维度 | 多进程 | 多线程 |
|---|---|---|
| 内存 | 每个进程独立地址空间，通信要走队列、管道或共享内存 | 共享进程内存，访问共享变量要加锁 |
| 创建开销 | 较大（fork / spawn） | 较小 |
| GIL | 不受 GIL 限制，能用满多核做 CPU 密集计算 | 受 GIL 限制，适合 I/O 密集任务 |
| 稳定性 | 子进程崩溃通常不影响父进程 | 一个线程崩溃可能拖垮整个进程 |

I/O 密集型优先用多线程、线程池或 `asyncio`；CPU 密集型用多进程或 `ProcessPoolExecutor`。

### 分布式进程

`multiprocessing.managers.BaseManager` 可以把队列暴露到另一台机器上，用一个管理器进程协调多个工作进程（需要设置认证密钥 `authkey`）。

```python
# manager.py：启动服务端并分发任务
from multiprocessing.managers import BaseManager
import queue

task_queue = queue.Queue()
result_queue = queue.Queue()

class QueueManager(BaseManager):
    pass

QueueManager.register('get_task_queue', callable=lambda: task_queue)
QueueManager.register('get_result_queue', callable=lambda: result_queue)

manager = QueueManager(address=('127.0.0.1', 5000), authkey=b'abc')
manager.start()
task = manager.get_task_queue()
result = manager.get_result_queue()
for i in range(10):
    task.put(i)
print(result.get(timeout=10))
manager.shutdown()
```

```python
# worker.py：连接服务端并消费任务
from multiprocessing.managers import BaseManager

class QueueManager(BaseManager):
    pass

QueueManager.register('get_task_queue')
QueueManager.register('get_result_queue')

manager = QueueManager(address=('127.0.0.1', 5000), authkey=b'abc')
manager.connect()
task = manager.get_task_queue()
result = manager.get_result_queue()
for _ in range(10):
    n = task.get(timeout=5)
    result.put(n * n)
```

上面的例子用本地回环地址演示，跨机器时把地址换成管理器所在机器的地址；真实程序还要处理 `queue.Empty`、任务结束信号和超时退出。

## 正则表达式

正则表达式用一套模式字符串描述要匹配的文本，`re` 模块负责编译和执行。模式里用到的字符串建议一律写原始字符串 `r'...'`，避免反斜杠被 Python 先转义一遍。

```python
import re

m = re.match(r'^\d{3}-\d{8}$', '010-12345678')   # 从开头匹配
s = re.search(r'\d+', 'abc123def456')           # 任意位置搜索第一个匹配
print(m.group(0), s.group(0))                   # 010-12345678 123

print(re.findall(r'\d+', 'a1b22c333'))           # ['1', '22', '333']
print(re.sub(r'\s+', ' ', 'a   b\t c'))          # 'a b c'
print(re.split(r'[,;\s]+', 'a,b; c  d'))         # ['a', 'b', 'c', 'd']
```

分组和命名分组：

```python
m = re.match(r'(\d{4})-(\d{2})-(\d{2})', '2024-01-02')
print(m.groups())                       # ('2024', '01', '02')
print(m.group(1), m.group(2))           # 2024 01

m = re.match(r'(?P<year>\d{4})-(?P<month>\d{2})', '2024-01')
print(m.group('year'), m.groupdict())   # 2024 {'year': '2024', 'month': '01'}
```

常用模式语法：

| 写法 | 含义 |
|---|---|
| `.` | 任意字符（默认不含换行） |
| `\d` / `\w` / `\s` | 数字 / 字母数字下划线 / 空白 |
| `*` / `+` / `?` | 0 次或多次 / 1 次或多次 / 0 或 1 次 |
| `{m,n}` | 重复 m 到 n 次 |
| `*?` / `+?` | 非贪婪匹配，尽量少匹配 |
| `^` / `$` | 行首 / 行尾（`re.M` 下匹配每行） |
| `[abc]` / `[^abc]` | 字符集合 / 排除集合 |
| `(?:...)` | 只分组不捕获 |

贪婪与非贪婪：

```python
html = '<div>a</div><div>b</div>'
print(re.findall(r'<div>.*</div>', html))    # ['<div>a</div><div>b</div>']
print(re.findall(r'<div>.*?</div>', html))   # ['<div>a</div>', '<div>b</div>']
```

标志：`re.I` 忽略大小写，`re.M` 让 `^`/`$` 逐行生效，`re.S` 让 `.` 匹配换行，`re.X` 允许在模式里写空白和注释。常用组合可以先 `pattern = re.compile(r'...', re.I)` 复用；匹配失败时 `match()` / `search()` 返回 `None`，调用 `.group()` 前要先判断。

## 常用内建模块

### datetime

```python
from datetime import date, datetime, timedelta, timezone

now = datetime.now()
utc_now = datetime.now(timezone.utc)       # 带时区（aware）的时间
dt = datetime(2024, 1, 2, 3, 4, 5)
print(dt.strftime('%Y-%m-%d %H:%M:%S'))    # 格式化输出
print(datetime.strptime('2024-01-02 03:04:05', '%Y-%m-%d %H:%M:%S'))
print(dt + timedelta(days=1, hours=2))     # 时间加减
print(dt.timestamp())                      # 本地时间对应的秒级时间戳
print(date(2024, 1, 2).isoweekday())       # 1~7，周一是 1
```

时间戳是 UTC 秒数；跨时区计算和存储统一用带时区的 `datetime`，展示时再转成本地时区。`datetime.utcnow()` 返回不带时区的时间，容易和本地时间混用，不推荐。

### collections

```python
from collections import Counter, OrderedDict, defaultdict, deque, namedtuple

Point = namedtuple('Point', ['x', 'y'])
p = Point(1, 2)
print(p.x, p.y)                     # 1 2

dq = deque([1, 2, 3])
dq.appendleft(0)
dq.pop()
print(dq)                           # deque([0, 1, 2])

dd = defaultdict(list)
dd['a'].append(1)
dd['a'].append(2)
print(dd['missing'])                # []，访问不存在的键会自动创建默认值

c = Counter('abracadabra')
print(c.most_common(2))             # [('a', 5), ('b', 2)]

od = OrderedDict([('b', 1), ('a', 2)])
od.move_to_end('b')
print(list(od))                     # ['a', 'b']
```

Python 3.7+ 普通 `dict` 保持插入顺序，`OrderedDict` 主要用在需要 `move_to_end()` 或比较顺序的场景。`ChainMap` 可以把多个字典串起来查找，常用于“命令行参数 → 环境变量 → 默认配置”的优先级叠加。

### argparse

命令行参数解析，标准库自带，不用手写 `sys.argv`：

```python
import argparse

parser = argparse.ArgumentParser(description='demo')
parser.add_argument('name')
parser.add_argument('--count', type=int, default=1)
parser.add_argument('--verbose', action='store_true')
args = parser.parse_args()
print(args.name, args.count, args.verbose)
```

运行 `python demo.py Bob --count 3 --verbose`，`args` 会得到 `Namespace(name='Bob', count=3, verbose=True)`；`--help` 自动生成帮助文本。

### base64

把任意二进制数据编码成只含 ASCII 字符的文本，常用于在 JSON、URL 或邮件里携带二进制数据；它不是加密。

```python
import base64

s = b'hello'
b64 = base64.b64encode(s)
print(b64)                              # b'aGVsbG8='
print(base64.b64decode(b64))            # b'hello'
url_safe = base64.urlsafe_b64encode(b'\xfb\xff')
print(url_safe, base64.urlsafe_b64decode(url_safe))
```

### struct

在 Python 值和 C 结构体风格的二进制字节之间转换，做网络协议或文件头解析时用：

```python
import struct

packed = struct.pack('>I', 10240099)      # > 大端，I 无符号 4 字节整数
print(packed)                             # b'\x00\x9c@c'
print(struct.unpack('>I', packed))        # (10240099,)
print(struct.unpack('>Hh', b'\x00\x01\x00\x02'))
```

格式符含义：`b`/`B` 有符号/无符号 1 字节，`h`/`H` 2 字节，`i`/`I` 4 字节，`q`/`Q` 8 字节，`f`/`d` 4/8 字节浮点，`s` 字节串；前缀 `<` 小端、`>` 大端、`!` 网络字节序。

### hashlib

对字节串做摘要，文本要先 `encode()`；摘要不可逆，用来校验完整性或存密码哈希（密码要加盐并使用 `pbkdf2_hmac` / `scrypt` 等慢哈希，不要只做一次 `md5`）：

```python
import hashlib

data = b'hello'
print(hashlib.md5(data).hexdigest())
print(hashlib.sha256(data).hexdigest())

h = hashlib.sha256()
for chunk in [b'hel', b'lo']:
    h.update(chunk)
print(h.hexdigest())
```

### hmac

带密钥的消息摘要，用来验证消息没有被篡改；比较签名时用 `hmac.compare_digest()`，避免普通字符串比较的短路时间差：

```python
import hmac

digest = hmac.new(b'secret-key', b'message', 'sha256').hexdigest()
print(digest)
print(hmac.compare_digest(digest, hmac.new(b'secret-key', b'message', 'sha256').hexdigest()))
```

### itertools

处理可迭代对象和迭代器的工具集，大多是惰性的：

```python
import itertools

print(list(itertools.islice(itertools.count(1, 2), 5)))   # [1, 3, 5, 7, 9]
print(list(itertools.takewhile(lambda x: x < 5, [1, 2, 5, 6])))  # [1, 2]
print(list(itertools.chain([1, 2], ['a', 'b'])))          # [1, 2, 'a', 'b']
print(list(itertools.permutations('abc', 2)))
print(list(itertools.combinations('abc', 2)))
print([(k, list(g)) for k, g in itertools.groupby('AAABBBCCAAA')])
```

`groupby()` 只合并相邻的相同元素，分组前通常先排序；`cycle()` 会无限循环，取用时配合 `islice()`。

### contextlib

前面「错误处理」的 `with 与上下文管理器` 一节已经讲了 `contextmanager`、`closing`、`suppress`、`redirect_stdout` 和 `ExitStack`，都在 `contextlib` 里，这里不再重复。

### urllib

标准库的 HTTP（HyperText Transfer Protocol，超文本传输协议）客户端和 URL 工具；项目里更常用第三方 `requests`，但偶尔在不能装第三方包的环境下会用到：

```python
from urllib.parse import parse_qs, quote, urlencode, urlparse
from urllib.request import Request, urlopen

params = urlencode({'q': '中文 搜索'})
url = 'https://httpbin.org/get?' + params
req = Request(url, headers={'User-Agent': 'demo/1.0'})
with urlopen(req, timeout=5) as resp:
    print(resp.status)
    body = resp.read().decode('utf-8')

print(quote('a b/中'))
print(urlparse('https://example.com:8080/a/b?x=1&y=2'))
print(parse_qs('x=1&y=2'))
```

### XML

`xml.etree.ElementTree` 可以解析和生成 XML，简单场景够用：

```python
import xml.etree.ElementTree as ET

xml_text = '<root><item id="1">hello</item><item id="2">world</item></root>'
root = ET.fromstring(xml_text)
for item in root.findall('item'):
    print(item.attrib['id'], item.text)

new_root = ET.Element('root')
ET.SubElement(new_root, 'item', id='3').text = 'new'
ET.ElementTree(new_root).write('out.xml', encoding='utf-8', xml_declaration=True)
```

### HTMLParser

标准库的 HTML（HyperText Markup Language，超文本标记语言）解析器，继承它并重写回调即可抽出标签和文本：

```python
from html.parser import HTMLParser

class MyParser(HTMLParser):
    def handle_starttag(self, tag, attrs):
        print('start', tag, attrs)

    def handle_data(self, data):
        if data.strip():
            print('text', data.strip())

MyParser().feed('<div class="box">hello <b>world</b></div>')
```

如果页面结构复杂，优先用第三方的 `BeautifulSoup` 或 `lxml`。

## 常用第三方模块

这些包需要用 `pip install` 安装（Pillow 的导入名是 `PIL`）。

### Pillow

图像处理库，用来打开、裁剪、缩放、滤镜和保存图片：

```python
from PIL import Image

img = Image.open('input.png')
print(img.size, img.mode)
img.thumbnail((200, 200))              # 等比缩放到 200x200 以内，原地修改
img.save('thumb.jpg')
```

### requests

比 `urllib` 好用的 HTTP 客户端：

```python
import requests

resp = requests.get('https://httpbin.org/get', params={'q': 'python'}, timeout=5)
resp.raise_for_status()                # 4xx/5xx 时抛异常
data = resp.json()

resp = requests.post('https://httpbin.org/post', json={'name': 'Bob'}, timeout=5)
print(resp.status_code, resp.text[:100])

with requests.Session() as s:
    s.headers.update({'User-Agent': 'demo/1.0'})
    r = s.get('https://httpbin.org/headers', timeout=5)
```

浏览器能访问、`requests` 却返回 403 时，通常是对方检查了 `User-Agent` 等请求头；需要会话保持（Cookie）时用 `requests.Session()`。并发爬取用 `requests` 配线程池或 `httpx` / `aiohttp`。

### chardet

检测字节串的编码，处理来源不明的网页或旧文本文件：

```python
import chardet

print(chardet.detect(b'\xe4\xb8\xad\xe6\x96\x87'))
# {'encoding': 'utf-8', 'confidence': 0.99, 'language': ''}
```

### psutil

获取进程和系统资源信息，跨平台：

```python
import psutil

print(psutil.cpu_percent(interval=1))
print(psutil.virtual_memory().percent)
print(psutil.disk_usage('/').percent)
print(psutil.net_io_counters())
p = psutil.Process()
print(p.pid, p.name(), p.memory_info().rss)
```

## 图形界面

Python 自带 `tkinter`，适合做小工具；入门阶段更常用 `turtle` 画图，能直观看到循环和函数的效果。

```python
import turtle

t = turtle.Turtle()
t.speed(5)
for _ in range(4):
    t.forward(100)
    t.right(90)
turtle.done()
```

`turtle.done()` 让窗口保持不关闭；在交互式环境里运行会直接弹出一个窗口。真正给用户用的桌面程序，除了 `tkinter` 还有 `PyQt` / `PySide`、`wxPython`，或者直接做成 Web 界面。

## 网络编程

### TCP/IP 简介

网络通信按层分工：IP（Internet Protocol，网际协议）负责寻址和路由，把数据包送到目标主机；TCP（Transmission Control Protocol，传输控制协议）在 IP 之上提供可靠、有序、面向连接的字节流；UDP（User Datagram Protocol，用户数据报协议）无连接、不保证到达和顺序，但头部和握手开销小。端口号（0–65535）区分同一台主机上的不同服务，常见端口如 HTTP 80、HTTPS 443、SSH 22。

Python 的 `socket` 模块包装了操作系统的 socket API。TCP 服务端流程是 `socket()` → `bind()` → `listen()` → `accept()`；客户端是 `socket()` → `connect()`；连接建立后用 `send()` / `recv()` 收发。更多协议细节见 [Python 与计算机网络](/docs/Python与计算机基础/计算机网络.html)。

### TCP 编程

一个支持多个客户端的回声服务端：

```python
# tcp_server.py
import socket
import threading

def handle(conn, addr):
    with conn:                         # 退出时自动关闭连接
        print('Connected by', addr)
        while True:
            data = conn.recv(1024)
            if not data:               # 对方关闭连接时 recv 返回空字节
                break
            conn.sendall(data.upper())

with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(('127.0.0.1', 9999))
    s.listen(5)
    print('listening on 127.0.0.1:9999')
    while True:
        conn, addr = s.accept()
        threading.Thread(target=handle, args=(conn, addr), daemon=True).start()
```

客户端：

```python
import socket

with socket.create_connection(('127.0.0.1', 9999), timeout=5) as s:
    s.sendall(b'hello')
    print(s.recv(1024))                # b'HELLO'
```

`recv(1024)` 最多读 1024 字节，TCP 是字节流，不保留消息边界：一次 `sendall` 发出的内容可能分多次 `recv` 读到，两次发送也可能粘在一起。所以实际协议要自己定界，例如“长度前缀 + 数据”或“一行一条消息（按 `\n` 切）”。

### UDP 编程

UDP 不需要 `listen` / `accept`，直接用 `sendto` / `recvfrom`：

```python
# udp_server.py
import socket

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
    s.bind(('127.0.0.1', 9999))
    data, addr = s.recvfrom(1024)
    print('Received from', addr, data)
    s.sendto(b'ACK:' + data, addr)
```

```python
# udp_client.py
import socket

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
    s.sendto(b'hello', ('127.0.0.1', 9999))
    data, addr = s.recvfrom(1024)
    print(data, addr)
```

UDP 适合 DNS、视频、游戏状态这类允许丢包、追求低延迟的场景；它不保证数据一定到达，需要应用层自己做超时和重试。

## 电子邮件

### SMTP 发送邮件

`email` 负责构造邮件内容，`smtplib` 负责把邮件交给发信服务器。服务器地址、端口和密码按邮箱服务商的说明填写（常见是 SSL 465 或 STARTTLS 587）；密码不要写死在代码里，从环境变量读取。

```python
import os
import smtplib
from email.message import EmailMessage

msg = EmailMessage()
msg['From'] = 'sender@example.com'
msg['To'] = 'receiver@example.com'
msg['Subject'] = '测试邮件'
msg.set_content('你好，这是一封测试邮件。')

with smtplib.SMTP_SSL('smtp.example.com', 465, timeout=10) as smtp:
    smtp.login('sender@example.com', os.environ['SMTP_PASSWORD'])
    smtp.send_message(msg)
```

### POP3 收取邮件

`poplib` 连接收信服务器，按序号取原始邮件文本，再用 `email` 解析：

```python
import poplib
from email.parser import BytesParser

server = poplib.POP3_SSL('pop.example.com', 995, timeout=10)
try:
    server.user('user@example.com')
    server.pass_('password')
    count, size = server.stat()
    print('邮件数量:', count, '总大小:', size)
    _, lines, _ = server.retr(1)
    msg = BytesParser().parsebytes(b'\r\n'.join(lines))
    print(msg['Subject'])
finally:
    server.quit()
```

POP3 通常会把邮件下载到本地并从服务器删除；如果要在多个设备间同步状态、只同步邮件头，用 `imaplib` 走 IMAP 协议。收邮件和发邮件一样，注意超时和异常处理。

## 访问数据库

### SQLite

`sqlite3` 是标准库自带的关系数据库，数据存在单个文件里，适合本地数据和测试：

```python
import sqlite3

conn = sqlite3.connect('test.db')
conn.row_factory = sqlite3.Row          # 查询结果可以按列名访问
conn.execute('CREATE TABLE IF NOT EXISTS user (id INTEGER PRIMARY KEY, name TEXT, score INTEGER)')
conn.execute('INSERT INTO user (name, score) VALUES (?, ?)', ('Bob', 90))  # 参数化，防注入
conn.commit()

rows = conn.execute('SELECT id, name FROM user WHERE score >= ?', (60,)).fetchall()
for row in rows:
    print(row['id'], row['name'])
conn.close()
```

`with conn:` 管理的是事务（正常提交、异常回滚），**不会关闭连接**；连接用完要 `conn.close()`。Python 3.12+ 还提供 `autocommit` 连接参数来控制事务模式。

### MySQL

MySQL 是独立的数据库服务，需要额外安装驱动（例如 `pip install pymysql`）并先启动数据库：

```python
import pymysql

conn = pymysql.connect(
    host='127.0.0.1', port=3306,
    user='root', password='password',
    database='test', charset='utf8mb4',
    cursorclass=pymysql.cursors.DictCursor,
)
try:
    cur = conn.cursor()
    try:
        cur.execute('INSERT INTO user (name, score) VALUES (%s, %s)', ('Bob', 90))
        conn.commit()
        cur.execute('SELECT id, name FROM user WHERE score >= %s', (60,))
        print(cur.fetchall())
    finally:
        cur.close()
finally:
    conn.close()
```

生产环境不要每个请求都新建连接，用连接池（如 SQLAlchemy 的 `pool_size` / `max_overflow` 或 `DBUtils.PooledDB`）。

### SQLAlchemy

SQLAlchemy 是 Python 生态最常用的 ORM（Object-Relational Mapping，对象关系映射）和数据库工具包：把类和表、对象和行对应起来，写业务代码时不用手拼 SQL（Structured Query Language，结构化查询语言），同时支持直接执行 SQL。以 2.x 写法为例：

```python
from sqlalchemy import String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = 'user'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(32))
    score: Mapped[int] = mapped_column(default=0)

engine = create_engine('sqlite:///test.db')
Base.metadata.create_all(engine)

with Session(engine) as session:
    session.add(User(name='Bob', score=90))
    session.commit()
    users = session.scalars(select(User)).all()
    print(users)
```

事务、索引、隔离级别和连接池的详细内容见 [Python 与数据库](/docs/Python与计算机基础/数据库.html)。

## Web 开发

### HTTP 协议简介

HTTP（HyperText Transfer Protocol，超文本传输协议）是请求-响应协议：客户端发请求（方法、路径、请求头、可选的请求体），服务端返回响应（状态码、响应头、响应体）。常见方法：`GET` 查询、`POST` 提交、`PUT` 整体替换、`PATCH` 局部更新、`DELETE` 删除；状态码 `2xx` 成功、`3xx` 重定向、`4xx` 客户端错误、`5xx` 服务端错误。

### HTML 与 WSGI

HTML（HyperText Markup Language，超文本标记语言）描述网页结构。Web 框架要遵守 WSGI（Web Server Gateway Interface，Web 服务器网关接口）规范，才能被 Gunicorn 等服务器加载。一个最小 WSGI 应用：

```python
from wsgiref.simple_server import make_server

def app(environ, start_response):
    path = environ.get('PATH_INFO', '/')
    body = f'<h1>Hello, {path}</h1>'.encode('utf-8')
    start_response('200 OK', [('Content-Type', 'text/html; charset=utf-8')])
    return [body]

with make_server('127.0.0.1', 8000, app) as server:
    server.serve_forever()
```

### 使用 Web 框架

Flask 适合快速搭小项目和 API；Django 自带 ORM、Admin、表单等全套；FastAPI 原生支持异步和自动 API 文档。

```python
# app.py
from flask import Flask, render_template, request

app = Flask(__name__)

@app.route('/')
def index():
    return '<h1>Hello, Flask!</h1>'

@app.route('/hello/<name>')
def hello(name):
    return f'Hello, {name}!'

@app.route('/search')
def search():
    q = request.args.get('q', '')
    return f'搜索: {q}'

if __name__ == '__main__':
    app.run(debug=True)          # 仅开发用，生产用 gunicorn 等启动
```

### 模板

模板把 HTML 和动态数据分开，Flask 用 Jinja2，模板文件放在 `templates/` 目录：

```html
<!-- templates/hello.html -->
<h1>Hello, {{ name }}!</h1>
<ul>
  {% for item in items %}
    <li>{{ item }}</li>
  {% endfor %}
</ul>
```

```python
from flask import render_template

@app.route('/page')
def page():
    return render_template('hello.html', name='Bob', items=['a', 'b'])
```

更多框架用法见站内的 [Flask 基础](/docs/后端/语言与框架/Flask基础.html)、[Django 基础](/docs/后端/语言与框架/Django基础.html) 和 [FastAPI 基础](/docs/后端/语言与框架/FastAPI基础.html)。

## 异步 IO

### 协程

`async def` 定义的函数调用后返回协程对象，不会立即执行；要等 `await` 或交给事件循环调度。`await` 后面只能是可等待对象（协程、任务、`asyncio.sleep()` 等），它会在等待期间把控制权交回事件循环，让其他协程运行。

```python
import asyncio

async def say_after(delay, what):
    await asyncio.sleep(delay)
    print(what)

async def main():
    await say_after(1, 'hello')
    await say_after(1, 'world')

asyncio.run(main())
```

`asyncio.run()` 创建事件循环并运行传入的协程，退出时关闭循环，只能调用一次。3.4–3.10 的旧教程里还有 `@asyncio.coroutine` 和 `yield from` 写法，现代 Python 用 `async` / `await` 即可。

### 使用 asyncio

要并发执行多个协程，不能一个个 `await`，而要用 `asyncio.create_task()` 或 `asyncio.gather()`：

```python
import asyncio

async def work(name, seconds):
    print(f'{name} start')
    await asyncio.sleep(seconds)
    print(f'{name} done')
    return name

async def main():
    t1 = asyncio.create_task(work('A', 1))
    t2 = asyncio.create_task(work('B', 2))
    results = await asyncio.gather(t1, t2)
    print(results)                 # ['A', 'B']

asyncio.run(main())
```

Python 3.11+ 可以用 `async with asyncio.TaskGroup() as tg:` 管理一组任务，其中任一任务失败时其余任务会被取消。注意：在协程里不要调用会阻塞事件循环的同步操作（如 `time.sleep()`、同步 `requests.get()`），要么换成异步库（`asyncio.sleep()` / `aiohttp`），要么用 `await asyncio.to_thread(func, ...)` 丢到线程里执行。

### 使用 aiohttp

`aiohttp` 是异步 HTTP 客户端/服务端库，配合 `async with` 使用：

```python
import asyncio
import aiohttp

async def fetch(session, url):
    async with session.get(url, timeout=5) as resp:
        return resp.status, await resp.text()

async def main():
    async with aiohttp.ClientSession() as session:
        result = await fetch(session, 'https://example.com')
        print(result[0])

asyncio.run(main())
```

异步并发适合网络请求、爬虫、Web 服务这类 I/O 密集场景；CPU 密集任务仍要用多进程，或把计算部分放到进程池。更多网络细节见 [Python 与计算机网络](/docs/Python与计算机基础/计算机网络.html)。

## Numpy

### 矩阵

```python
import numpy as np

# 一维数组，一维数组可以理解为一个简单的列表，没有行和列的概念，只有一个轴（axis=0）
arr1d = np.array([100, 200])
print("一维数组形状:", arr1d.shape)  # 输出 (2,)
print("一维数组维度:", arr1d.ndim)   # 输出 1

# 二维数组
arr2d = np.array([[100, 200]])
print("二维数组形状:", arr2d.shape)  # 输出 (1, 2)
print("二维数组维度:", arr2d.ndim)   # 输出 2
```

## 常用包与工具库与开发环境

### 深度学习

#### 框架

TensorFlow
Keras
PyTorch

#### 数据处理与扩展

NumPy & Pandas 数值计算（矩阵运算）和结构化数据处理（CSV 与 Excel 读取、清洗；CSV 即 Comma-Separated Values，逗号分隔值）的基础库。
OpenCV 图像处理库，支持图像增强、特征提取，常用于计算机视觉预处理。
XGBoost/LightGBM 梯度提升树框架，适用于结构化数据的高效分类和回归任务（如 Kaggle 竞赛

环境：Jupyter Notebook/Lab PyCharm Google Colab VS Code

### 嵌入式开发

#### 硬件交互与微控制器

MicroPython：Python 精简版，可在 ESP32、Raspberry Pi Pico 等微控制器运行，支持 GPIO 控制。
PySerial：串口通信库，用于与 Arduino、传感器进行数据交互。
RPi.GPIO：树莓派 GPIO 控制库，支持引脚读写、PWM 输出。
CircuitPython 库

#### 物联网协议与工具

MQTT（paho-mqtt） 轻量级消息传输协议库，用于设备与云端通信。
PyUSB USB 设备控制库，支持自定义硬件通信协议

环境：Thonny VS Code

### 服务器

#### Web 框架与 API 开发

Django 全功能框架，内置 ORM、Admin 后台，适合中大型企业级应用（如电商平台）。[Django 简介 | 菜鸟教程](https://www.runoob.com/django/django-intro.html)
Flask 轻量级，灵活扩展，适合小型项目或微服务。 [Flask 项目结构 | 菜鸟教程](https://www.runoob.com/flask/flask-layout.html)
FastAPI 高性能异步框架，自动生成 API 文档，适合微服务和实时应用。

Gunicorn/uWSGI
WSGI 服务器，用于生产环境部署 Flask/Django 应用。
Celery
分布式任务队列，处理异步任务（如邮件发送、定时任务）。

环境：VS Code PyCharm Spyder
