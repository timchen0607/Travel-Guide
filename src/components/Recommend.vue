<template>
  <div ref="root">
  <div :class="'card-' + recMode" v-if="loading === 1">
    <Card
      v-for="item in result"
      :key="idOf(recMode, item)"
      :item="item"
      :mode="recMode"
    />
  </div>
  <div v-if="loading === 0">
    <Loading :loadMode="recMode" :amount="parseInt(amount)" />
  </div>
  <div v-if="loading === -1">
    <Error />
  </div>
  </div>
</template>

<script>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { getTravelInfo, getNearbyInfo } from "../api";
import { dataFilter } from "../random.js";
import { idOf } from "../format.js";
import Card from "../components/Card.vue";
import Loading from "../components/Loading.vue";
import Error from "../components/Error.vue";

export default {
  name: "Recommend",
  props: {
    recMode: String,
    lat: Number,
    lon: Number,
    page: Number,
    amount: String,
    // 延後載入：捲動到畫面附近才呼叫 API，沒看到的區塊不耗額度
    lazy: Boolean,
  },
  components: { Card, Loading, Error },
  setup(props) {
    const loading = ref(0);
    const result = ref(null);
    const root = ref(null);
    let observer = null;
    const loadData = () => {
      const load = props.lat
        ? getNearbyInfo(props.recMode, props.lat, props.lon, props.page)
        : getTravelInfo(props.recMode, "Taiwan", props.page);
      load
        .then((res) => {
          if (res.items.length === 0) throw new Error();
          // 同一天內推薦結果固定，重新整理不會變
          const day = new Date().toDateString();
          const seed = [day, props.recMode, props.lat, props.lon, props.page].join();
          return dataFilter(res.items, props.amount, seed);
        })
        .then((data) => {
          result.value = data;
          loading.value = 1;
        })
        .catch(() => (loading.value = -1));
    };

    onMounted(() => {
      if (!props.lazy || !("IntersectionObserver" in window)) return loadData();
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          observer.disconnect();
          loadData();
        },
        { rootMargin: "300px" }
      );
      observer.observe(root.value);
    });
    onBeforeUnmount(() => observer && observer.disconnect());

    return { loading, result, root, idOf };
  },
};
</script>
