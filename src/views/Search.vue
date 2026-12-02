<template>
  <div class="search" v-if="loading === 1">
    <div class="banner boxShadow">
      <img
        class="banner-img"
        :src="getUrl()"
        alt="Travel Guide"
        title="Travel Guide"
      />
      <h1 class="banner-text" v-text="getTitle()"></h1>
    </div>
    <div class="mode">
      <router-link
        :to="getLink('ScenicSpot')"
        :class="['mode-btn bdrs-sm', { active: mode === 'ScenicSpot' }]"
        replace
      >
        景點
      </router-link>
      <router-link
        :to="getLink('Restaurant')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Restaurant' }]"
        replace
      >
        餐飲
      </router-link>
      <router-link
        :to="getLink('Hotel')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Hotel' }]"
        replace
      >
        旅宿
      </router-link>
      <router-link
        :to="getLink('Activity')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Activity' }]"
        replace
      >
        活動
      </router-link>
    </div>
    <div :class="'card-' + mode">
      <Card
        v-for="item in result"
        :key="idOf(mode, item)"
        :item="item"
        :mode="mode"
      />
    </div>
    <button
      :class="['loadBtn fz-md bdrs-sm', { hide: loadBtn }]"
      @click="loadData"
    >
      載入更多
    </button>
  </div>
  <div class="search" v-if="loading === 0">
    <div class="banner boxShadow">
      <img
        class="banner-loading"
        src="../assets/images/banner_Home.png"
        alt="Travel Guide"
        title="Travel Guide"
      />
    </div>
    <div class="mode"></div>
    <Loading :loadMode="mode" :amount="parseInt(6)" />
  </div>
  <div class="search" v-if="loading === -1">
    <div class="banner boxShadow">
      <img
        class="banner-img"
        :src="getUrl()"
        alt="Travel Guide"
        title="Travel Guide"
      />
    </div>
    <div class="mode">
      <router-link
        :to="getLink('ScenicSpot')"
        :class="['mode-btn bdrs-sm', { active: mode === 'ScenicSpot' }]"
        replace
      >
        景點
      </router-link>
      <router-link
        :to="getLink('Restaurant')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Restaurant' }]"
        replace
      >
        餐飲
      </router-link>
      <router-link
        :to="getLink('Hotel')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Hotel' }]"
        replace
      >
        旅宿
      </router-link>
      <router-link
        :to="getLink('Activity')"
        :class="['mode-btn bdrs-sm', { active: mode === 'Activity' }]"
        replace
      >
        活動
      </router-link>
    </div>
    <Error />
  </div>
</template>

<script>
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getTravelInfo, getNearbyInfo } from "../api";
import { idOf } from "../format.js";
import { cityLib, modeLib } from "../lib.js";
import Card from "../components/Card.vue";
import Loading from "../components/Loading.vue";
import Error from "../components/Error.vue";

export default {
  name: "Search",
  props: { mode: String, city: String },
  components: { Card, Loading, Error },
  emits: ["setMode"],
  setup(props, { emit }) {
    const loading = ref(0);
    const route = useRoute();
    const router = useRouter();
    const parm = route.params;
    let pageIdx = 1;
    let fetching = false;
    const result = ref([]);
    const loadBtn = ref(true);
    const verify = () => {
      if (parm.strict && parm.strict !== "T" && parm.strict !== "F")
        return true;
      if (Object.keys(modeLib).indexOf(parm.mode) < 0) return true;
      if (parm.city && !cityLib[parm.city]) return true;
      return false;
    };
    const loadData = () => {
      if (verify()) return router.replace({ name: "Home" });
      // 載入中不重複送出（避免連點「載入更多」）
      if (fetching) return;
      fetching = true;
      loadBtn.value = true;
      emit("setMode", parm.mode);
      const strict = parm.strict === "T";
      const load = parm.city
        ? getTravelInfo(parm.mode, parm.city, pageIdx, parm.keyword, strict)
        : getNearbyInfo(parm.mode, parm.lat, parm.lon, pageIdx);
      load
        .then((res) => {
          // API 回傳滿一頁代表可能還有下一頁（無圖片的資料已被過濾）
          loadBtn.value = res.count < 18;
          if (res.items.length === 0 && pageIdx === 1) throw new Error();
          result.value.push(...res.items);
          pageIdx += 1;
          setTimeout(() => (loading.value = 1), 500);
          if (pageIdx === 2) window.scrollTo({ top: 0, behavior: "smooth" });
        })
        .catch(() => (loading.value = -1))
        .finally(() => (fetching = false));
    };
    const getTitle = () => {
      if (parm.keyword) return parm.keyword.split(",").join(" ");
      else if (parm.city) return parm.city.replace(/[A-Z]/g, " $&");
      else return parm.mode;
    };
    const getUrl = () => require(`../assets/images/banner_${props.mode}.png`);
    const getLink = (mode) =>
      parm.city
        ? `/${mode}/${parm.strict}/${parm.city}/${parm.keyword || ""}`
        : `/${mode}/${parm.lat}/${parm.lon}`;

    onMounted(() => loadData());

    return {
      loading,
      result,
      loadData,
      loadBtn,
      idOf,
      getTitle,
      getUrl,
      getLink,
    };
  },
};
</script>

<style lang="scss" scoped>
@import "../assets/scss/_variables.scss";

.search {
  padding: min(2rem, 4vw);
}
.banner {
  position: relative;
  width: 100%;
  height: min(300px, 40vw);
  background-color: $c_light;
  border-radius: 1rem;
  overflow: hidden;
  &-img {
    width: 100%;
    height: 100%;
    object-position: center left;
    object-fit: cover;
  }
  &-loading {
    width: 100%;
    height: 100%;
    object-position: center right;
    object-fit: contain;
  }
  &-text {
    position: absolute;
    top: 70%;
    left: 1em;
    color: $c_light;
    font-size: min(4rem, 5vw);
    font-weight: bold;
    text-shadow: 0 0 1rem #00000099;
    transform: translateY(-50%);
  }
}
.mode {
  margin: 1.5rem 0;
  @include pad {
    text-align: center;
  }
  &-btn {
    display: inline-block;
    margin: 0 min(0.5rem, 1.5vw);
    padding: 0.3rem 0.8rem;
    color: $c_main;
    border: 1px solid $c_main;
    text-decoration: none;
    cursor: pointer;
    &.active {
      color: $c_light;
      background-color: $c_main;
    }
  }
}
.loadBtn {
  display: block;
  margin: 0 auto;
  padding: 0.5rem 4rem;
  color: $c_main;
  border: none;
  outline: none;
  transition: color 0.5s, background-color 0.5s;
  cursor: pointer;
  &.hide {
    opacity: 0;
  }
  &:hover {
    color: $c_light;
    background-color: $c_main;
  }
}
</style>
