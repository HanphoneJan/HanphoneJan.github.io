// JavaGuide 参考篇映射：给 `pnpm javaguide:fetch <topic>` 用。
//
// 用途与 `solutions:fetch`（抓力扣高赞题解）相同：动笔前先读这一主题公认的讲法、
// 切入点和结构，再按自己的事实清单写。**只学讲法，不抄原文；JavaGuide 不是事实依据**，
// 版本差异、运行时行为以 official 列出的官方文档 / PEP / JEP / 源码为准。
//
// 抓取物默认落在仓库内的 `.javaguide-refs/<topic>/`（已 gitignore），不入库。

const OS_GENERIC = [
  'cs-basics/operating-system/process-and-thread.html',
  'cs-basics/operating-system/memory-management.html',
  'cs-basics/operating-system/virtual-memory.html',
  'cs-basics/operating-system/io-multiplexing.html',
  'cs-basics/operating-system/ipc.html',
  'cs-basics/operating-system/dead-lock.html',
  'cs-basics/operating-system/zero-copy.html',
  'cs-basics/operating-system/cpu-scheduling-and-load.html',
]

const NETWORK_GENERIC = [
  'cs-basics/network/tcp-reliability-guarantee.html',
  'cs-basics/network/tcp-connection-and-disconnection.html',
  'cs-basics/network/tcp-byte-stream-udp-datagram.html',
  'cs-basics/network/io-model.html',
  'cs-basics/network/other-network-questions.html',
  'cs-basics/network/other-network-questions2.html',
  'cs-basics/network/http-vs-https.html',
  'cs-basics/network/http1.0-vs-http1.1.html',
  'cs-basics/network/application-layer-protocol.html',
  'cs-basics/network/the-whole-process-of-accessing-web-pages.html',
  'cs-basics/network/dns.html',
]

const DATABASE_GENERIC = [
  'database/basis.html',
  'database/mysql/mysql-questions-01.html',
  'database/mysql/transaction-isolation-level.html',
  'database/mysql/mysql-index.html',
  'database/mysql/mysql-index-invalidation.html',
  'database/mysql/mysql-query-execution-plan.html',
  'database/mysql/innodb-implementation-of-mvcc.html',
  'database/mysql/how-sql-executed-in-mysql.html',
  'database/mysql/mysql-logs.html',
  'database/sql/sql-questions-01.html',
  'database/sql/sql-questions-02.html',
  'database/sql/sql-questions-03.html',
  'database/sql/sql-questions-04.html',
  'database/sql/sql-questions-05.html',
]

const DATA_STRUCTURE_GENERIC = [
  'cs-basics/data-structure/linear-data-structure.html',
  'cs-basics/data-structure/hash-table.html',
  'cs-basics/data-structure/tree.html',
  'cs-basics/data-structure/red-black-tree.html',
  'cs-basics/data-structure/heap.html',
  'cs-basics/data-structure/lru-cache.html',
  'cs-basics/data-structure/skip-list.html',
]

const MEMORY_GENERIC = [
  'cs-basics/operating-system/memory-management.html',
  'cs-basics/operating-system/virtual-memory.html',
]

const COMPILER_GENERIC = [
  'cs-basics/operating-system/interrupt-exception-syscall.html',
]

export const TOPICS = {
  'os-java': {
    desc: 'Java 与操作系统：JVM 进程、线程/虚拟线程、内存区域、NIO/Selector、信号、容器限制',
    pages: [
      ...OS_GENERIC,
      'java/jvm/memory-area.html',
      'java/jvm/jvm-garbage-collection.html',
      'java/concurrent/virtual-thread.html',
      'java/concurrent/java-thread-pool-summary.html',
      'java/concurrent/threadlocal.html',
      'java/io/nio-basis.html',
      'java/io/io-model.html',
    ],
    official: [
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html',
      'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Thread.html',
      'https://openjdk.org/jeps/444',
      'https://openjdk.org/jeps/491',
      'https://openjdk.org/jeps/506',
    ],
  },
  'os-python': {
    desc: 'Python 与操作系统：CPython 进程/线程/GIL、asyncio、fd 与多路复用、信号、容器',
    pages: [...OS_GENERIC],
    official: [
      'https://docs.python.org/3/library/os.html',
      'https://docs.python.org/3/library/multiprocessing.html',
      'https://docs.python.org/3/library/threading.html',
      'https://docs.python.org/3/library/asyncio.html',
      'https://docs.python.org/3/library/selectors.html',
      'https://docs.python.org/3/library/signal.html',
      'https://peps.python.org/pep-0703/',
    ],
  },
  'network-java': {
    desc: 'Java 与计算机网络：Socket、NIO、HttpClient、Netty、TLS、DNS、排障',
    pages: [
      ...NETWORK_GENERIC,
      'java/io/nio-basis.html',
      'java/io/io-model.html',
      'system-design/framework/netty.html',
    ],
    official: [
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.net.http/java/net/http/HttpClient.html',
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/net/Socket.html',
      'https://netty.io/wiki/user-guide-for-4.x.html',
    ],
  },
  'network-python': {
    desc: 'Python 与计算机网络：socket、HTTP 客户端、asyncio 网络、TLS、DNS、排障',
    pages: [...NETWORK_GENERIC],
    official: [
      'https://docs.python.org/3/library/socket.html',
      'https://docs.python.org/3/library/asyncio-stream.html',
      'https://docs.python.org/3/library/ssl.html',
      'https://docs.python.org/3/library/http.client.html',
      'https://docs.python.org/3/library/socket.html#socket.getaddrinfo',
    ],
  },
  'database-java': {
    desc: 'Java 与数据库：JDBC、事务与 @Transactional、索引、HikariCP、JPA/Hibernate、MyBatis',
    pages: [
      ...DATABASE_GENERIC,
      'system-design/framework/spring/spring-transaction.html',
      'system-design/framework/mybatis/mybatis-interview.html',
    ],
    official: [
      'https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html',
      'https://docs.spring.io/spring-framework/reference/data-access/transaction.html',
      'https://docs.jboss.org/hibernate/orm/6.6/userguide/html_single/Hibernate_User_Guide.html',
      'https://mybatis.org/mybatis-3/',
    ],
  },
  'database-python': {
    desc: 'Python 与数据库：DB-API、事务与隔离、索引、psycopg_pool、SQLAlchemy、异步驱动',
    pages: [...DATABASE_GENERIC],
    official: [
      'https://peps.python.org/pep-0249/',
      'https://www.psycopg.org/psycopg3/docs/',
      'https://docs.sqlalchemy.org/en/20/',
      'https://www.postgresql.org/docs/current/transaction-iso.html',
    ],
  },
  'data-structure-java': {
    desc: 'Java 与数据结构：ArrayList/LinkedList、HashMap、TreeMap、ArrayDeque、PriorityQueue、并发容器',
    pages: [
      ...DATA_STRUCTURE_GENERIC,
      'java/collection/arraylist-source-code.html',
      'java/collection/linkedlist-source-code.html',
      'java/collection/hashmap-source-code.html',
      'java/collection/linkedhashmap-source-code.html',
      'java/collection/priorityqueue-source-code.html',
      'java/collection/concurrent-hash-map-source-code.html',
      'java/collection/arrayblockingqueue-source-code.html',
      'java/collection/copyonwritearraylist-source-code.html',
      'java/collection/java-collection-precautions-for-use.html',
      'java/collection/java-collection-questions-01.html',
      'java/collection/java-collection-questions-02.html',
      'java/concurrent/java-concurrent-collections.html',
    ],
    official: [
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html',
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html',
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Deque.html',
      'https://openjdk.org/jeps/193',
    ],
  },
  'data-structure-python': {
    desc: 'Python 与数据结构：list、dict/set、deque、heapq、容器选型',
    pages: [...DATA_STRUCTURE_GENERIC],
    official: [
      'https://docs.python.org/3/library/stdtypes.html',
      'https://docs.python.org/3/library/collections.html',
      'https://docs.python.org/3/library/heapq.html',
      'https://github.com/python/cpython/blob/main/Objects/dictobject.c',
    ],
  },
  'memory-java': {
    desc: 'Java 与内存管理：JVM 内存区域、对象布局/TLAB、GC、堆外内存、OOM 与容器 OOMKilled',
    pages: [
      ...MEMORY_GENERIC,
      'java/jvm/memory-area.html',
      'java/jvm/jvm-intro.html',
      'java/jvm/jvm-garbage-collection.html',
      'java/jvm/jvm-parameters-intro.html',
      'java/jvm/jvm-in-action.html',
      'java/jvm/jdk-monitoring-and-troubleshooting-tools.html',
    ],
    official: [
      'https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html',
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/ByteBuffer.html',
      'https://openjdk.org/jeps/439',
      'https://openjdk.org/jeps/423',
    ],
  },
  'memory-python': {
    desc: 'Python 与内存管理：对象布局、pymalloc、引用计数与 GC、内存观测、MemoryError 与 OOMKilled',
    pages: [...MEMORY_GENERIC],
    official: [
      'https://docs.python.org/3/c-api/memory.html',
      'https://docs.python.org/3/library/gc.html',
      'https://docs.python.org/3/library/tracemalloc.html',
      'https://docs.python.org/3/c-api/object.html',
    ],
  },
  'compiler-java': {
    desc: 'Java 与编译原理：class 文件、字节码、泛型擦除、类加载、JIT、volatile/synchronized',
    pages: [
      ...COMPILER_GENERIC,
      'java/jvm/class-file-structure.html',
      'java/jvm/class-loading-process.html',
      'java/jvm/classloader.html',
      'java/basis/generics-and-wildcards.html',
      'java/basis/syntactic-sugar.html',
      'java/basis/reflection.html',
      'java/basis/proxy.html',
      'java/basis/java-keyword-summary.html',
      'java/concurrent/jmm.html',
    ],
    official: [
      'https://docs.oracle.com/javase/specs/jvms/se21/html/index.html',
      'https://docs.oracle.com/javase/specs/jls/se21/html/index.html',
      'https://openjdk.org/jeps/286',
    ],
  },
  'compiler-python': {
    desc: 'Python 与编译原理：AST、字节码、解释器、LEGB、import、exec/eval',
    pages: [],
    official: [
      'https://docs.python.org/3/reference/executionmodel.html',
      'https://docs.python.org/3/reference/datamodel.html',
      'https://docs.python.org/3/library/dis.html',
      'https://docs.python.org/3/library/ast.html',
      'https://docs.python.org/3/library/importlib.html',
      'https://peps.python.org/pep-0552/',
      'https://peps.python.org/pep-0659/',
    ],
  },
}

export const BASE_URL = 'https://javaguide.cn/'

export function pageUrl(page) {
  if (/^https?:\/\//.test(page)) return page
  return BASE_URL + page.replace(/^\//, '')
}
